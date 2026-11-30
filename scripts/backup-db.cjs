/**
 * Backup database Supabase Gahasa Financial (semua tabel public) ke JSON.
 *
 * Dipakai oleh .github/workflows/daily-backup.yml. Hasilnya dienkripsi di
 * workflow sebelum diunggah karena repo ini publik. Jangan pernah meng-commit
 * folder backups/ (sudah di-.gitignore).
 *
 * Lokal: node scripts/backup-db.cjs  (membaca SUPABASE_MGMT_TOKEN dari .env)
 */
const fs = require('fs');
const path = require('path');

const PROJECT_ID = process.env.SUPABASE_PROJECT_ID || 'grxqecmplrbgjhhxzmaz';
const TABLES = ['categories', 'transactions', 'budgeting', 'assets', 'settings', 'app_owners', 'recurring_transactions'];

function readToken() {
  if (process.env.SUPABASE_MGMT_TOKEN) return process.env.SUPABASE_MGMT_TOKEN;
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return '';
  const m = fs.readFileSync(envPath, 'utf8').match(/^SUPABASE_MGMT_TOKEN=(\S+)/m);
  return m ? m[1] : '';
}

// API Supabase kadang membalas 5xx sesaat (mis. 30 Nov: "Failed to check user auth status").
// Coba ulang hingga 4 kali dengan jeda bertambah sebelum menganggap backup gagal.
async function query(token, sql) {
  for (let attempt = 1; ; attempt++) {
    try { return await queryOnce(token, sql); }
    catch (err) {
      if (attempt >= 4 || !/HTTP (5\d\d|429)|fetch failed/.test(err.message)) throw err;
      console.log(`  … coba ulang (${attempt}) setelah ${attempt * 5} detik: ${err.message.slice(0, 80)}`);
      await new Promise(r => setTimeout(r, attempt * 5000));
    }
  }
}

async function queryOnce(token, sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROJECT_ID}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  });
  const body = await res.json();
  if (!res.ok || !Array.isArray(body)) {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(body).slice(0, 200)}`);
  }
  return body;
}

async function main() {
  const token = readToken();
  if (!token) {
    console.error('[ERROR] SUPABASE_MGMT_TOKEN tidak ditemukan.');
    process.exit(1);
  }

  const existing = (await query(token,
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
  )).map(r => r.table_name);

  const backup = {
    meta: { timestamp: new Date().toISOString(), projectId: PROJECT_ID, trigger: process.env.TRIGGER_TAG || 'LOCAL', version: 1 },
    tables: {},
  };
  const stats = [];
  let failed = false;

  for (const tbl of TABLES) {
    if (!existing.includes(tbl)) {
      stats.push(`| ${tbl} | – | belum ada |`);
      continue;
    }
    try {
      const rows = await query(token, `SELECT * FROM public.${tbl}`);
      backup.tables[tbl] = rows;
      stats.push(`| ${tbl} | ${rows.length} | OK |`);
      console.log(`  ✓ ${tbl}: ${rows.length} baris`);
    } catch (err) {
      failed = true;
      stats.push(`| ${tbl} | 0 | ERROR |`);
      console.error(`  ✗ ${tbl}: ${err.message}`);
    }
  }

  const unknown = existing.filter(t => !TABLES.includes(t));
  if (unknown.length) console.log(`::warning::Tabel baru belum masuk daftar backup: ${unknown.join(', ')}`);

  const dir = path.join(__dirname, '..', 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = backup.meta.timestamp.replace(/[:.]/g, '-').slice(0, 19);
  const out = path.join(dir, `database_${backup.meta.trigger}_${stamp}.json`);
  fs.writeFileSync(out, JSON.stringify(backup, null, 2));
  console.log(`Tersimpan: ${path.basename(out)}`);

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      `### Backup Gahasa Financial (${backup.meta.trigger})\n\n| Tabel | Baris | Status |\n|---|---|---|\n${stats.join('\n')}\n`);
  }
  if (failed) process.exit(1);
}

main().catch(err => { console.error(err); process.exit(1); });
