// Verifikasi backup terenkripsi terbaru, SEPENUHNYA DI MEMORI (tidak ada berkas
// backup yang ditulis ke disk):
//   1. ambil artifact dari run backup sukses terakhir (GitHub Actions)
//   2. buka zip & dekripsi AES-256 dengan BACKUP_PASSPHRASE (.env)
//   3. bandingkan jumlah baris per tabel dengan produksi (baca saja)
//   4. pulihkan ke Postgres sementara (PGlite: skema + semua migrasi) dan
//      pastikan jumlah baris hasil pemulihan sama dengan isi backup
// Hanya nama tabel & jumlah baris yang dicetak — tidak pernah isi data.
//   node scripts/verify-backup.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'gahasapurba/gahasa-financial-dashboard';
const PROJECT = 'grxqecmplrbgjhhxzmaz';
// Urutan pemulihan mengikuti foreign key (transactions → recurring_transactions).
const ORDER = ['categories', 'recurring_transactions', 'transactions', 'budgeting', 'assets', 'settings', 'app_owners'];

const env = fs.readFileSync(path.join(root, '.env'), 'utf8');
const envVal = (k) => (env.match(new RegExp(`^${k}=(\\S+)`, 'm')) || [])[1];
const passphrase = process.env.BACKUP_PASSPHRASE || envVal('BACKUP_PASSPHRASE');
const token = process.env.SUPABASE_MGMT_TOKEN || envVal('SUPABASE_MGMT_TOKEN');
if (!passphrase || !token) { console.error('BACKUP_PASSPHRASE / SUPABASE_MGMT_TOKEN belum ada di .env'); process.exit(2); }

let fail = 0;
const ok = (name, cond, extra = '') => { if (!cond) fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };
const gh = (args, encoding = 'utf8') => execFileSync('gh', args, { encoding, maxBuffer: 512 * 1024 * 1024 });

/** Ekstrak satu-satunya entri .enc dari zip (di memori) lewat central directory. */
function unzipFirst(buf, suffix) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('zip tidak valid');
  let p = buf.readUInt32LE(eocd + 16);
  const entries = buf.readUInt16LE(eocd + 10);
  for (let i = 0; i < entries; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nLen = buf.readUInt16LE(p + 28), xLen = buf.readUInt16LE(p + 30), cLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nLen).toString();
    if (name.endsWith(suffix)) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      return { name, data: method === 8 ? zlib.inflateRawSync(data) : data };
    }
    p += 46 + nLen + xLen + cLen;
  }
  throw new Error(`tidak ada entri *${suffix}`);
}

async function liveCounts() {
  const sql = `select ${ORDER.map(t => `(select count(*) from public.${t}) as ${t}`).join(', ')}`;
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/database/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: sql }),
  });
  const row = (await res.json())[0];
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v)]));
}

process.on('uncaughtException', (e) => { console.error(`ERROR  ${e.message}`); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error(`ERROR  ${e?.message || e}`); process.exit(1); });

// 1. Run sukses terakhir & artifact-nya
const run = JSON.parse(gh(['run', 'list', '-R', REPO, '--workflow', 'daily-backup.yml', '-s', 'success', '-L', '1', '--json', 'databaseId,createdAt,event']))[0];
ok('ada run backup sukses', !!run, run ? `${run.createdAt} (${run.event})` : '');
const ageH = (Date.now() - new Date(run.createdAt).getTime()) / 36e5;
ok('backup terakhir < 36 jam', ageH < 36, `${ageH.toFixed(1)} jam lalu`);
const art = JSON.parse(gh(['api', `repos/${REPO}/actions/runs/${run.databaseId}/artifacts`])).artifacts[0];
ok('artifact tersedia & belum kedaluwarsa', !!art && !art.expired, art ? `${art.name.replace(/-\d{4}-\d{2}-\d{2}_\d+/, '')} · ${art.size_in_bytes} byte` : '');

// 2. Unduh, buka zip, dekripsi — semuanya Buffer di memori
const zip = gh(['api', art.archive_download_url], 'buffer');
const enc = unzipFirst(zip, '.enc');
ok('isi artifact hanya berkas terenkripsi', enc.name.endsWith('.json.enc') && !enc.data.subarray(0, 1).toString().startsWith('{'), enc.name.replace(/-\d{4}-\d{2}-\d{2}_\d+/, ''));
const plain = execFileSync('openssl', ['enc', '-d', '-aes-256-cbc', '-pbkdf2', '-iter', '600000', '-md', 'sha256', '-pass', 'env:BACKUP_PASSPHRASE'],
  { input: enc.data, env: { ...process.env, BACKUP_PASSPHRASE: passphrase }, maxBuffer: 512 * 1024 * 1024 });
const backup = JSON.parse(plain.toString('utf8'));
ok('dekripsi berhasil & JSON valid', !!backup.tables);

// 3. Bandingkan dengan produksi
const live = await liveCounts();
const counts = Object.fromEntries(ORDER.map(t => [t, backup.tables[t]?.length ?? -1]));
ok('semua tabel ada di backup', ORDER.every(t => Array.isArray(backup.tables[t])), ORDER.filter(t => !backup.tables[t]).join(','));
for (const t of ORDER) {
  const d = live[t] - counts[t];
  // Produksi boleh bertambah setelah backup dibuat (transaksi baru); berkurang = patut dicek.
  ok(`${t}: backup ${counts[t]} · produksi ${live[t]}`, d >= 0, d > 0 ? `(+${d} sejak backup)` : '');
}

// 4. Pulihkan ke PGlite
const db = new PGlite();
await db.exec(`
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id UUID PRIMARY KEY, email TEXT);
CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
`);
await db.exec(fs.readFileSync(path.join(root, 'supabase_schema.sql'), 'utf8'));
// Migrasi owner_only_access menolak jalan tanpa akun pemilik (pengaman agar tidak terkunci):
// siapkan akun pengganti sementara, lalu kosongkan lagi sebelum data backup dimasukkan.
const ownerId = backup.tables.app_owners?.[0]?.user_id || '00000000-0000-0000-0000-000000000001';
await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [ownerId, 'pemulihan@uji.invalid']);
await db.exec(`INSERT INTO public.settings (key, value) VALUES ('recovery_email', '"pemulihan@uji.invalid"')`);
for (const f of fs.readdirSync(path.join(root, 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
  await db.exec(fs.readFileSync(path.join(root, 'supabase', 'migrations', f), 'utf8').replace(/NOTIFY pgrst.*$/gm, ''));
}
await db.exec('DELETE FROM public.settings; DELETE FROM public.app_owners;');
// auth.users tidak ikut backup (dikelola Supabase Auth): buat baris pengganti untuk FK app_owners.
for (const o of backup.tables.app_owners || []) await db.query('INSERT INTO auth.users (id) VALUES ($1) ON CONFLICT DO NOTHING', [o.user_id]);
await db.exec('SET session_replication_role = replica;'); // trigger updated_at tidak menimpa nilai asli
for (const t of ORDER) {
  // Kolom generated (mis. transactions.year/month) dihitung ulang oleh Postgres, jadi dilewati.
  const cols = (await db.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND is_generated='NEVER' ORDER BY ordinal_position`, [t])).rows.map(r => `"${r.column_name}"`).join(', ');
  await db.query(`INSERT INTO public.${t} (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::public.${t}, $1::jsonb)`, [JSON.stringify(backup.tables[t])]);
}
await db.exec('SET session_replication_role = origin;');
for (const t of ORDER) {
  const n = Number((await db.query(`SELECT count(*) n FROM public.${t}`)).rows[0].n);
  ok(`pulihkan ${t}`, n === counts[t], `${n}/${counts[t]}`);
}
const orphan = Number((await db.query('SELECT count(*) n FROM public.transactions t WHERE recurring_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.recurring_transactions r WHERE r.id = t.recurring_id)')).rows[0].n);
ok('hasil pemulihan konsisten (tanpa transaksi yatim)', orphan === 0);

// Checksum isi (bukan cuma jumlah baris): hanya hasil cocok/tidak yang dicetak.
const SUM = {
  transactions: "select md5(coalesce(string_agg(id::text||':'||amount::text||':'||date::text, ',' order by id), '')) h from public.transactions",
  budgeting: "select md5(coalesce(string_agg(id::text||':'||coalesce(monthly_salary,0)::text||':'||coalesce(bonus_allowance,0)::text, ',' order by id), '')) h from public.budgeting",
  assets: "select md5(coalesce(string_agg(id::text||':'||coalesce(balance,0)::text, ',' order by id), '')) h from public.assets",
};
for (const [t, sql] of Object.entries(SUM)) {
  const restored = (await db.query(sql)).rows[0].h;
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/database/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: sql }),
  });
  const prod = (await res.json())[0]?.h;
  const same = restored === prod;
  // Bila produksi berubah setelah backup dibuat, checksum wajar berbeda → peringatan, bukan gagal.
  console.log(`${same ? 'PASS' : 'INFO'}  isi ${t} hasil pemulihan ${same ? 'identik dengan produksi' : 'berbeda dari produksi (ada perubahan sejak backup?)'}`);
}

console.log(fail ? `\n${fail} pemeriksaan GAGAL` : '\nBackup terbaru utuh & bisa dipulihkan.');
process.exit(fail ? 1 : 0);
