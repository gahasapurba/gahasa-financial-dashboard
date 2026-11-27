// Uji RLS Fase 1 di Postgres WASM (PGlite), tanpa menyentuh produksi.
// Urutan: stub Supabase → supabase_schema.sql → kondisi produksi lama (policy
// terbuka) → semua migrasi (dua kali, harus idempoten) → uji akses per peran.
// Jalankan: npm run test:rls
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const db = new PGlite();
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };

async function expectErr(name, sql, pattern) {
  try { await db.exec(sql); ok(name, false, '(no error)'); }
  catch (e) { ok(name, pattern.test(e.message), `-> ${e.message}`); }
}
async function asRole(role, sub, fn) {
  await db.exec(`RESET ROLE; SELECT set_config('request.jwt.claim.sub', '${sub || ''}', false); SET ROLE ${role};`);
  try { return await fn(); } finally { await db.exec('RESET ROLE;'); }
}
const count = async (tbl) => Number((await db.query(`SELECT count(*) n FROM public.${tbl}`)).rows[0].n);

const OWNER = '00000000-0000-0000-0000-00000000000a';
const STRANGER = '00000000-0000-0000-0000-00000000000b';
const TABLES = ['categories', 'transactions', 'budgeting', 'assets', 'settings'];

// --- Stub Supabase ---
await db.exec(`
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id UUID PRIMARY KEY, email TEXT);
CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;
`);

await db.exec(fs.readFileSync(path.join(root, 'supabase_schema.sql'), 'utf8'));

// Kondisi produksi sebelum Fase 1
await db.exec(`
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
${TABLES.map(t => `CREATE POLICY "Allow public read-write for ${t}" ON public.${t} FOR ALL USING (true) WITH CHECK (true);`).join('\n')}
INSERT INTO auth.users VALUES ('${OWNER}', 'Owner@X.id'), ('${STRANGER}', 'stranger@x.id');
INSERT INTO public.settings (key, value) VALUES
  ('recovery_email', '"owner@x.id"'), ('privacy_pin_hash', '"abc"'), ('auth_password_hash', '"def"');
INSERT INTO public.categories (name, type) VALUES ('Housing (21%)', 'Needs');
INSERT INTO public.transactions (date, description, category, amount) VALUES ('2026-11-01', 'Kopi', 'Housing (21%)', 20000);
INSERT INTO public.budgeting (year, month, month_name, monthly_salary) VALUES (2026, 12, 'December', 1000);
INSERT INTO public.assets (category, name, balance) VALUES ('Non-Liquid', 'BPJS', 500);
`);

const before = {};
for (const t of TABLES) before[t] = await count(t);

const migDir = path.join(root, 'supabase', 'migrations');
const migrations = fs.readdirSync(migDir).filter(f => f.endsWith('.sql')).sort()
  .map(f => fs.readFileSync(path.join(migDir, f), 'utf8').replace(/NOTIFY pgrst.*$/gm, ''));
for (const m of migrations) await db.exec(m);
for (const m of migrations) await db.exec(m);
ok('migrations run twice (idempotent)', true);

let same = true;
for (const t of TABLES) same = same && before[t] === await count(t);
ok('row counts unchanged', same, JSON.stringify(before));

const legacy = Number((await db.query(`SELECT count(*) n FROM pg_policies WHERE policyname ILIKE 'Allow public%'`)).rows[0].n);
ok('legacy open policies removed', legacy === 0, `left=${legacy}`);
const owners = (await db.query('SELECT user_id FROM public.app_owners')).rows.map(r => r.user_id);
ok('owner resolved from recovery_email (case-insensitive)', owners.length === 1 && owners[0] === OWNER, JSON.stringify(owners));

// --- anon ---
await asRole('anon', '', async () => {
  for (const t of TABLES) await expectErr(`anon cannot read ${t}`, `SELECT * FROM public.${t}`, /permission denied/);
  await expectErr('anon cannot insert transactions', "INSERT INTO public.transactions (date, description, category, amount) VALUES ('2026-11-02','x','y',1)", /permission denied/);
  await expectErr('anon cannot read app_owners', 'SELECT * FROM public.app_owners', /permission denied/);
  await expectErr('anon cannot call is_app_owner', 'SELECT public.is_app_owner()', /permission denied/);
});

// --- authenticated, bukan pemilik (mis. akun yang mendaftar sendiri) ---
await asRole('authenticated', STRANGER, async () => {
  for (const t of TABLES) {
    const n = (await db.query(`SELECT count(*) n FROM public.${t}`)).rows[0].n;
    ok(`stranger sees 0 rows in ${t}`, Number(n) === 0, `n=${n}`);
  }
  await expectErr('stranger cannot insert budgeting', "INSERT INTO public.budgeting (year, month, month_name) VALUES (2027, 1, 'January')", /row-level security/);
  await db.exec("UPDATE public.budgeting SET monthly_salary = 0");
  await db.exec("DELETE FROM public.transactions");
  await expectErr('stranger cannot add self to app_owners', `INSERT INTO public.app_owners (user_id) VALUES ('${STRANGER}')`, /permission denied/);
  const r = (await db.query('SELECT public.is_app_owner() v')).rows[0].v;
  ok('is_app_owner() false for stranger', r === false);
});
ok('stranger update/delete affected nothing', (await count('transactions')) === 1 &&
  Number((await db.query('SELECT monthly_salary FROM public.budgeting')).rows[0].monthly_salary) === 1000);

// --- pemilik ---
await asRole('authenticated', OWNER, async () => {
  for (const t of TABLES) {
    const n = Number((await db.query(`SELECT count(*) n FROM public.${t}`)).rows[0].n);
    ok(`owner reads ${t}`, n === before[t], `n=${n}`);
  }
  await db.exec(`INSERT INTO public.budgeting (year, month, month_name, monthly_salary, notes) VALUES (2026, 12, 'December', 2000, 'THR')
                 ON CONFLICT (year, month) DO UPDATE SET monthly_salary = EXCLUDED.monthly_salary, notes = EXCLUDED.notes`);
  const b = (await db.query('SELECT monthly_salary, notes FROM public.budgeting WHERE month = 12')).rows[0];
  ok('owner upserts budgeting incl. notes', Number(b.monthly_salary) === 2000 && b.notes === 'THR', JSON.stringify(b));
  await db.exec("INSERT INTO public.transactions (date, description, category, amount) VALUES ('2026-11-03','Makan','Housing (21%)',30000)");
  await db.exec("DELETE FROM public.transactions WHERE description = 'Makan'");
  ok('owner inserts & deletes transactions', (await count('transactions')) === 1);
  await db.exec(`UPDATE public.settings SET value = '"newhash"' WHERE key = 'privacy_pin_hash'`);
  ok('owner updates PIN hash', (await db.query("SELECT value #>> '{}' v FROM public.settings WHERE key='privacy_pin_hash'")).rows[0].v === 'newhash');
  await expectErr('owner cannot read app_owners via API', 'SELECT * FROM public.app_owners', /permission denied/);
});

// --- migrasi menolak jalan bila pemilik tidak ditemukan ---
const fresh = new PGlite();
await fresh.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE SCHEMA auth;
  CREATE TABLE auth.users (id UUID PRIMARY KEY, email TEXT);
  CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;`);
await fresh.exec(fs.readFileSync(path.join(root, 'supabase_schema.sql'), 'utf8'));
await fresh.exec(`INSERT INTO public.settings (key, value) VALUES ('recovery_email', '"nobody@x.id"')`);
try {
  for (const m of migrations) await fresh.exec(m);
  ok('migration aborts when no owner matches', false, '(no error)');
} catch (e) {
  ok('migration aborts when no owner matches', /Tidak ada akun pemilik/.test(e.message), `-> ${e.message.slice(0, 80)}`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
