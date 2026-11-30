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
for (const t of TABLES.filter(t => t !== 'settings')) same = same && before[t] === await count(t);
ok('row counts unchanged (selain settings lama)', same, JSON.stringify(before));
const keys = (await db.query('SELECT key FROM public.settings ORDER BY key')).rows.map(r => r.key);
ok('settings lama (hash password, email pemulihan) dibersihkan; PIN tetap', JSON.stringify(keys) === '["privacy_pin_hash"]', JSON.stringify(keys));
const fn = (await db.query("SELECT proconfig FROM pg_proc WHERE proname = 'update_updated_at_column'")).rows[0];
const legacyCols = Number((await db.query("SELECT count(*) n FROM information_schema.columns WHERE table_schema='public' AND ((table_name='categories' AND column_name='percentage') OR (table_name='assets' AND column_name='account_name'))")).rows[0].n);
ok('kolom warisan (categories.percentage, assets.account_name) dihapus', legacyCols === 0, `sisa=${legacyCols}`);
const DROPPED = [['categories', 'color'], ['categories', 'icon'], ['budgeting', 'month_name'], ['budgeting', 'total_income'], ['transactions', 'is_completed'], ['transactions', 'notes'], ['recurring_transactions', 'notes'], ['transactions', 'year'], ['transactions', 'month']];
const leftover = [];
for (const [t, c] of DROPPED) if (Number((await db.query('SELECT count(*) n FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2 AND column_name=$3', ['public', t, c])).rows[0].n)) leftover.push(`${t}.${c}`);
ok('kolom tak terpakai hasil audit dihapus (9 kolom)', leftover.length === 0, leftover.join(','));
const keptNotes = Number((await db.query("SELECT count(*) n FROM information_schema.columns WHERE table_schema='public' AND column_name='notes' AND table_name IN ('budgeting','assets')")).rows[0].n);
ok('notes budget & aset (dipakai) tetap ada', keptNotes === 2);
ok('update_updated_at_column: search_path dikunci', JSON.stringify(fn.proconfig || []).includes('search_path'), JSON.stringify(fn.proconfig));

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
await asRole('authenticated', OWNER, async () => {
  await expectErr('klien tidak bisa memanggil fungsi trigger updated_at', 'SELECT public.update_updated_at_column()', /permission denied|trigger functions can only be called as triggers/);
  await db.exec("UPDATE public.transactions SET updated_at = '2000-01-01' WHERE description = 'Kopi'");
  await db.exec("UPDATE public.transactions SET amount = amount + 1 WHERE description = 'Kopi'");
  const u = (await db.query("SELECT updated_at > '2001-01-01' AS fresh FROM public.transactions WHERE description = 'Kopi'")).rows[0];
  ok('trigger updated_at tetap berjalan setelah EXECUTE dicabut', u?.fresh === true);
});

// --- authenticated, bukan pemilik (mis. akun yang mendaftar sendiri) ---
await asRole('authenticated', STRANGER, async () => {
  for (const t of TABLES) {
    const n = (await db.query(`SELECT count(*) n FROM public.${t}`)).rows[0].n;
    ok(`stranger sees 0 rows in ${t}`, Number(n) === 0, `n=${n}`);
  }
  await expectErr('stranger cannot insert budgeting', "INSERT INTO public.budgeting (year, month) VALUES (2027, 1)", /row-level security/);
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
    ok(`owner reads ${t}`, n === (t === 'settings' ? 1 : before[t]), `n=${n}`);
  }
  await db.exec(`INSERT INTO public.budgeting (year, month, monthly_salary, notes) VALUES (2026, 12, 2000, 'THR')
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

// --- Pengeluaran berulang (Fase 4) ---
await asRole('anon', '', async () => {
  await expectErr('anon cannot read recurring_transactions', 'SELECT * FROM public.recurring_transactions', /permission denied/);
  await expectErr('anon cannot run generator', "SELECT public.generate_recurring_transactions('2026-12-01')", /permission denied/);
});
await asRole('authenticated', OWNER, async () => {
  await db.exec(`INSERT INTO public.recurring_transactions (id, description, category, amount, account, day_of_month, start_month)
                 VALUES ('11111111-1111-4111-8111-111111111111', 'Langganan streaming', 'Subscriptions (11%)', 186000, 'Bank Mandiri', 31, '2026-01-01'),
                        ('22222222-2222-4222-8222-222222222222', 'Iuran (nonaktif)', 'Housing (21%)', 50000, 'Bank Jago', 5, '2026-01-01')`);
  await db.exec(`UPDATE public.recurring_transactions SET is_active = false WHERE description LIKE 'Iuran%'`);
  await db.exec(`INSERT INTO public.recurring_transactions (description, category, amount, day_of_month, start_month, end_month)
                 VALUES ('Cicilan 2 bulan', 'Housing (21%)', 1000000, 10, '2026-02-01', '2026-03-01')`);
  const n1 = Number((await db.query("SELECT public.generate_recurring_transactions('2026-03-30') n")).rows[0].n);
  // streaming: 31 Jan, 28 Feb (dipotong ke akhir bulan), Mar belum jatuh tempo (31 > 30) → 2; cicilan: 10 Feb, 10 Mar → 2
  ok('generator creates due transactions only', n1 === 4, `n=${n1}`);
  const dates = (await db.query("SELECT date::text d FROM public.transactions WHERE recurring_id = '11111111-1111-4111-8111-111111111111' ORDER BY date")).rows.map(r => r.d);
  ok('day 31 clamps to end of February', JSON.stringify(dates) === '["2026-01-31","2026-02-28"]', JSON.stringify(dates));
  const n2 = Number((await db.query("SELECT public.generate_recurring_transactions('2026-03-30') n")).rows[0].n);
  ok('generator is idempotent', n2 === 0, `n=${n2}`);
  await db.exec("DELETE FROM public.transactions WHERE recurring_id = '11111111-1111-4111-8111-111111111111' AND recurring_period = '2026-02'");
  const n3 = Number((await db.query("SELECT public.generate_recurring_transactions('2026-03-31') n")).rows[0].n);
  const feb = Number((await db.query("SELECT count(*) n FROM public.transactions WHERE recurring_period = '2026-02' AND recurring_id = '11111111-1111-4111-8111-111111111111'")).rows[0].n);
  ok('deleted occurrence is not recreated; next due month is', n3 === 1 && feb === 0, `n=${n3} feb=${feb}`);
  const inactive = Number((await db.query("SELECT count(*) n FROM public.transactions WHERE recurring_id = '22222222-2222-4222-8222-222222222222'")).rows[0].n);
  ok('inactive rule generates nothing', inactive === 0);
  const n4 = Number((await db.query("SELECT public.generate_recurring_transactions('2026-05-31') n")).rows[0].n);
  const cicilan = Number((await db.query("SELECT count(*) n FROM public.transactions WHERE description = 'Cicilan 2 bulan'")).rows[0].n);
  ok('end_month respected', cicilan === 2 && n4 === 2, `cicilan=${cicilan} n=${n4}`);
  await expectErr('duplicate occurrence blocked by unique index', `INSERT INTO public.transactions (date, description, category, amount, recurring_id, recurring_period) VALUES ('2026-01-31','dup','x',1,'11111111-1111-4111-8111-111111111111','2026-01')`, /duplicate key|unique/);
  await expectErr('future date rejected', "SELECT public.generate_recurring_transactions(CURRENT_DATE + 10)", /Tanggal tidak valid/);
});
await asRole('authenticated', STRANGER, async () => {
  const n = Number((await db.query('SELECT count(*) n FROM public.recurring_transactions')).rows[0].n);
  ok('stranger sees 0 recurring rules', n === 0);
  const g = Number((await db.query("SELECT public.generate_recurring_transactions('2026-12-01') n")).rows[0].n);
  ok('stranger generator creates nothing', g === 0, `n=${g}`);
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
