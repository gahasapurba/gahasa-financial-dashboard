// Uji alur utama dengan sesi & Supabase tiruan (data sintetis). Memastikan setiap
// aksi benar-benar menulis ke "database" dan hasilnya tampil. Tidak menyentuh produksi.
//   node e2e/flows.mjs            → dev server
//   CSP=1 node e2e/flows.mjs      → build produksi + `vite preview` dengan header
//                                   netlify.toml (CSP asli); setiap pelanggaran CSP = gagal.
import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { installMock, MOCK_PATH, TEST_PASSWORD } from './mock-supabase.mjs';
import { TEST_EMAIL, TEST_PIN } from './fixtures.mjs';
import { findChrome } from './chrome.mjs';

const PORT = 5196;
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };

async function settle(page) { await page.waitForNetworkIdle({ idleTime: 200, timeout: 6000 }).catch(() => {}); await sleep(150); }
async function click(page, selector, re) {
  const found = await page.evaluate((sel, src) => {
    const r = new RegExp(src, 'i');
    const el = [...document.querySelectorAll(sel)].find(e => !e.disabled && (r.test((e.textContent || '').trim()) || r.test(e.getAttribute('aria-label') || '')));
    if (el) { el.scrollIntoView({ block: 'center' }); el.click(); return true; }
    return false;
  }, selector, re.source);
  if (!found) console.log(`      (tidak menemukan ${selector} ${re})`);
  await settle(page);
  return found;
}
async function fill(page, selector, value) {
  await page.$eval(selector, (el) => { el.focus(); el.select?.(); });
  await page.evaluate((sel) => { const el = document.querySelector(sel); const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set; set.call(el, ''); el.dispatchEvent(new Event('input', { bubbles: true })); }, selector);
  await page.type(selector, value);
}
const text = (page) => page.evaluate(() => document.body.innerText);
const dialogText = (page) => page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].map(d => d.innerText).join('\n'));

const CSP = process.env.CSP === '1';
const viteEnv = { ...process.env, VITE_SUPABASE_URL: ORIGIN + MOCK_PATH, VITE_SUPABASE_ANON_KEY: 'anon-uji' };
const VITE_BIN = path.join('node_modules', '.bin', 'vite');
if (CSP) execFileSync(VITE_BIN, ['build', '--outDir', 'dist-uji', '--emptyOutDir', '--logLevel', 'error'], { env: viteEnv, stdio: 'inherit' });
const vite = spawn(VITE_BIN, CSP ? ['preview', '--outDir', 'dist-uji', '--port', String(PORT), '--strictPort'] : ['--port', String(PORT), '--strictPort'], {
  detached: true, stdio: 'ignore', env: viteEnv,
});
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(ORIGIN)).ok) break; } catch { /* belum siap */ } await sleep(250); }
  browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
  const page = await browser.newPage();
  await page.emulateTimezone('Asia/Jakarta');
  await page.setViewport({ width: 1366, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const cspViolations = [];
  if (CSP) {
    // Service worker diuji terpisah (e2e/pwa.mjs); di sini dilewati agar mock Supabase deterministik.
    await page.setBypassServiceWorker(true);
    page.on('console', m => { if (/Content Security Policy/i.test(m.text())) cspViolations.push(m.text().slice(0, 160)); });
    await page.evaluateOnNewDocument(() => {
      document.addEventListener('securitypolicyviolation', (e) => console.error(`Content Security Policy: ${e.violatedDirective} ${e.blockedURI}`));
    });
    const res = await fetch(ORIGIN + '/');
    ok('header CSP produksi terpasang di server uji', /script-src 'self'/.test(res.headers.get('content-security-policy') || ''));
  }
  const mock = await installMock(page, { loggedIn: false });
  const writes = (m, t) => mock.writes.filter(w => w.method === m && w.table === t).length;
  const txCount = () => mock.store.transactions.length;

  // --- Masuk ---
  await page.goto(ORIGIN + '/', { waitUntil: 'networkidle0' });
  ok('layar masuk tampil, data belum dimuat', /Masuk/.test(await text(page)) && !mock.writes.length);
  await fill(page, 'input[type=email]', 'salah@example.invalid');
  await fill(page, 'input[autocomplete=current-password]', 'salah');
  await click(page, 'button[type=submit]', /Masuk/);
  ok('password salah ditolak', /Email atau password salah/.test(await text(page)));
  await fill(page, 'input[type=email]', TEST_EMAIL);
  await fill(page, 'input[autocomplete=current-password]', TEST_PASSWORD);
  await click(page, 'button[type=submit]', /Masuk/);
  await settle(page);
  ok('masuk berhasil, dasbor tampil', !(await page.$('.gf-lock')) && /Total Net Worth/.test(await text(page)));

  // --- PIN ---
  ok('nominal tersembunyi sebelum PIN', /••••••/.test(await text(page)));
  await click(page, 'header button', /tampilkan nominal/);
  await fill(page, '.gf-pin', '000000');
  await click(page, '[role=dialog] button', /^Buka$/);
  ok('PIN salah ditolak', /PIN salah/.test(await dialogText(page)));
  await fill(page, '.gf-pin', TEST_PIN);
  await click(page, '[role=dialog] button', /^Buka$/);
  ok('PIN benar menampilkan nominal', !(await page.$('[role=dialog]')) && /Rp\d/.test(await text(page)));

  // --- Catat transaksi ---
  const before = txCount();
  await click(page, 'header button', /^Catat$/);
  await click(page, '[role=dialog] button', /^Simpan$/);
  ok('validasi: nominal & deskripsi wajib', /Nominal harus lebih dari 0/.test(await dialogText(page)) && txCount() === before);
  await fill(page, 'input[name=amount]', '45000');
  await page.type('[role=dialog] input[maxlength="200"]', 'UJI OTOMATIS makan malam');
  await click(page, '[role=dialog] button', /^Simpan$/);
  ok('transaksi tersimpan ke database', txCount() === before + 1 && writes('POST', 'transactions') === 1);
  ok('layar sukses + rekap hari', /Pengeluaran tersimpan/.test(await dialogText(page)) && /UJI OTOMATIS makan malam/.test(await dialogText(page)));
  await click(page, '[role=dialog] button', /^Selesai$/);
  ok('transaksi baru tampil di daftar', /UJI OTOMATIS makan malam/.test(await text(page)));

  // --- Ubah & hapus transaksi uji (hanya baris UJI OTOMATIS) ---
  await click(page, 'button', /Ubah transaksi UJI OTOMATIS makan malam/);
  await fill(page, 'input[name=amount]', '47000');
  await click(page, '[role=dialog] button', /Simpan perubahan/);
  const edited = mock.store.transactions.find(t => t.description === 'UJI OTOMATIS makan malam');
  ok('ubah transaksi tersimpan', writes('PATCH', 'transactions') === 1 && Number(edited?.amount) === 47000);
  await click(page, '[role=dialog] button', /^Selesai$/);
  await click(page, 'button', /Hapus transaksi UJI OTOMATIS makan malam/);
  ok('konfirmasi hapus menyebut transaksi uji', /UJI OTOMATIS makan malam/.test(await dialogText(page)));
  await click(page, '[role=dialog] button', /Ya, hapus/);
  ok('hapus transaksi tersimpan', writes('DELETE', 'transactions') === 1 && !mock.store.transactions.some(t => t.description === 'UJI OTOMATIS makan malam'));
  ok('notifikasi hapus tampil', /dihapus/.test(await text(page)));

  // --- AI Chat ---
  const beforeAi = txCount();
  await click(page, 'header button', /AI Chat/);
  await page.type('[role=dialog] textarea', 'UJI OTOMATIS kopi 44rb jago jam 14:30\nUJI OTOMATIS grab 13.100 mandiri');
  ok('AI Chat membaca 2 item', /Terbaca 2 item/i.test(await dialogText(page)));
  await click(page, '[role=dialog] button', /Simpan 2 transaksi/);
  ok('AI Chat menyimpan 2 transaksi', txCount() === beforeAi + 2 && writes('POST', 'transactions') === 2);
  ok('AI Chat layar sukses', /2 transaksi tersimpan/.test(await dialogText(page)));
  await click(page, '[role=dialog] button', /^Selesai$/);

  // --- Ubah income ---
  await click(page, 'button', /Ubah income/);
  await fill(page, '[role=dialog] input[inputmode=numeric]:nth-of-type(1)', '12000000');
  await click(page, '[role=dialog] button', /^Simpan$/);
  const nov = mock.store.budgeting.find(b => b.month === 11);
  ok('income tersimpan + alokasi dihitung ulang', writes('POST', 'budgeting') === 1 && Number(nov.monthly_salary) === 12000000 && Number(nov.housing_budget) === Math.round((12000000 + Number(nov.bonus_allowance)) * 0.21));

  // --- Transaksi: cari & filter ---
  await click(page, '.gf-tabs a', /^Transaksi/);
  await fill(page, '#tx-search', 'UJI OTOMATIS');
  ok('pencarian menemukan 2 transaksi uji', /\b2\b transaksi/.test(await text(page)));
  await fill(page, '#tx-search', '');

  // --- Budget per bulan & aset ---
  await click(page, '.gf-tabs a', /Budget/);
  ok('tabel income 12 bulan tampil', /Income per bulan/.test(await text(page)) && /Desember/.test(await text(page)));
  await click(page, '.gf-tabs a', /Aset/);
  await click(page, 'button', /Ubah saldo Saldo BPJS Ketenagakerjaan \(JHT\)/);
  await fill(page, '[role=dialog] input[inputmode=numeric]', '4100000');
  await click(page, '[role=dialog] button', /^Simpan$/);
  ok('saldo aset tersimpan', writes('PATCH', 'assets') === 1 && Number(mock.store.assets.find(a => a.name.includes('JHT')).balance) === 4100000);

  // --- Fase 4: peringatan budget ---
  await click(page, '.gf-tabs a', /Ringkasan/);
  ok('banner peringatan budget tampil', /Peringatan budget/i.test(await text(page)));

  // --- Fase 4: atur alokasi ---
  await click(page, '.gf-tabs a', /Budget/);
  await click(page, 'button', /Atur alokasi/);
  await fill(page, '#rule-general_savings', '12');
  await click(page, '[role=dialog] button', /Simpan aturan/);
  ok('total ≠ 100% ditolak', /harus/i.test(await dialogText(page)) && !mock.store.settings.some(s => s.key === 'allocation_rules'));
  await fill(page, '#rule-emergency_savings', '3');
  const budgetPosts = writes('POST', 'budgeting');
  await click(page, '[role=dialog] button', /Simpan aturan/);
  const savedRules = mock.store.settings.find(s => s.key === 'allocation_rules')?.value;
  const nov2 = mock.store.budgeting.find(b => b.month === 11);
  const inc = Number(nov2.monthly_salary) + Number(nov2.bonus_allowance);
  ok('aturan alokasi tersimpan', savedRules?.savings?.general_savings === 12 && savedRules?.savings?.emergency_savings === 3);
  ok('bulan berjalan dihitung ulang dengan aturan baru', writes('POST', 'budgeting') === budgetPosts + 1 && Number(nov2.general_savings) === Math.round(inc * 0.12) && Number(nov2.emergency_savings) === Math.round(inc * 0.03));

  // --- Fase 4: pengeluaran berulang ---
  const beforeRec = txCount();
  await click(page, 'button', /^Tambah$/);
  await page.type('[role=dialog] input[placeholder^="Misal: Langganan"]', 'UJI OTOMATIS langganan');
  await fill(page, '[role=dialog] input[inputmode=numeric]', '50000');
  await fill(page, '[role=dialog] input[type=number]', '1');
  await page.$eval('[role=dialog] input[type=month]', (el) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(el, '2026-10'); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle(page);
  ok('info bulan lalu ikut dicatat tampil', /bulan-bulan sebelumnya/i.test(await dialogText(page)));
  await click(page, '[role=dialog] button', /^Simpan$/);
  await settle(page);
  const recTx = mock.store.transactions.filter(t => t.description === 'UJI OTOMATIS langganan').map(t => t.date).sort();
  ok('aturan berulang tersimpan & transaksi jatuh tempo dicatat', mock.store.recurring_transactions.length === 1 && JSON.stringify(recTx) === '["2026-10-01","2026-11-01"]' && txCount() === beforeRec + 2, JSON.stringify(recTx));
  ok('notifikasi transaksi berulang', /2 transaksi berulang dicatat/.test(await text(page)));
  await click(page, 'button', /Jeda UJI OTOMATIS langganan/);
  ok('aturan bisa dijeda', mock.store.recurring_transactions[0].is_active === false);

  // --- Fase 4: ekspor Excel ---
  const dl = (await import('node:fs')).mkdtempSync((await import('node:path')).join((await import('node:os')).tmpdir(), 'gf-dl-'));
  await (await page.createCDPSession()).send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await click(page, '.gf-tabs a', /^Transaksi/);
  await click(page, 'button', /^Ekspor$/);
  await click(page, '[role=dialog] button', /^Tahun 2026$/);
  await click(page, '[role=dialog] button', /Unduh Excel/);
  await sleep(1200);
  const fsm = await import('node:fs');
  const files = fsm.readdirSync(dl);
  const xlsx = files.find(f => f.endsWith('.xlsx'));
  const head = xlsx ? fsm.readFileSync((await import('node:path')).join(dl, xlsx)).subarray(0, 2).toString() : '';
  ok('file Excel terunduh & valid (ZIP)', !!xlsx && head === 'PK', files.join(','));

  // --- Tema ---
  const t0 = await page.evaluate(() => document.documentElement.dataset.theme);
  await click(page, 'header button', /Tema/);
  const t1 = await page.evaluate(() => document.documentElement.dataset.theme);
  ok('tombol tema mengganti tema', t0 !== t1 || (await page.evaluate(() => localStorage.getItem('gf_theme_choice'))) !== null);

  // --- Kunci ---
  await click(page, 'header button', /Kunci aplikasi/);
  ok('kunci kembali ke layar masuk & data dibersihkan', !!(await page.$('.gf-lock')) && !/UJI OTOMATIS/.test(await text(page)));
  ok('tidak ada request ke produksi', mock.blocked.length === 0);
  ok('tidak ada error halaman', errors.length === 0, errors.join(' | '));
  if (CSP) ok('tanpa pelanggaran CSP selama seluruh alur', cspViolations.length === 0, [...new Set(cspViolations)].join(' | '));
} catch (err) {
  fail++;
  console.error('ERROR', err);
} finally {
  if (browser) await browser.close();
  try { process.kill(-vite.pid); } catch { /* sudah mati */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
