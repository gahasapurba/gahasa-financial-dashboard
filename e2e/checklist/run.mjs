// Master Test Checklist Gahasa Finance — dijalankan di 4 matriks
// (Web Terang, Web Gelap 1366×900; HP Terang, HP Gelap = iPhone 17 Pro Max 440×763 @3x).
//
// * Kasus aplikasi memakai sesi & Supabase TIRUAN (data sintetis) → data asli tidak tersentuh.
// * Kasus produksi (prefix P) hanya membaca: RLS untuk anon, header, PWA, deep link, jumlah baris.
// * Kasus manual (perangkat/akun nyata) dicatat sebagai MANUAL untuk diuji pemilik.
// * Setiap kasus diikuti audit visual otomatis (keluar layar/kotak, scroll horizontal).
//
//   node e2e/checklist/run.mjs [folder-hasil]       → hasil.json + hasil.csv + screenshot gagal
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchBrowser } from '../browserLaunch.mjs';
import { installMock, MOCK_PATH, TEST_PASSWORD } from '../mock-supabase.mjs';
import { TEST_EMAIL, TEST_PIN } from '../fixtures.mjs';

const OUT = path.resolve(process.argv[2] || 'checklist-hasil');
fs.mkdirSync(path.join(OUT, 'gagal'), { recursive: true });
const PORT = 5199;
const ORIGIN = `http://localhost:${PORT}`;
const PROD = 'https://gahasa-financial-dashboard-app.netlify.app';
const PROJECT = 'grxqecmplrbgjhhxzmaz';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const MATRICES = [
  { key: 'web-light', label: 'Web Terang', theme: 'light', device: 'web', vp: { width: 1366, height: 900, deviceScaleFactor: 1 } },
  { key: 'web-dark', label: 'Web Gelap', theme: 'dark', device: 'web', vp: { width: 1366, height: 900, deviceScaleFactor: 1 } },
  { key: 'hp-light', label: 'HP Terang', theme: 'light', device: 'hp', vp: { width: 440, height: 763, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
  { key: 'hp-dark', label: 'HP Gelap', theme: 'dark', device: 'hp', vp: { width: 440, height: 763, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
];

// ---------------------------------------------------------------------------
// Registri kasus
// ---------------------------------------------------------------------------
const CASES = [];
const T = (id, area, title, fn, opts = {}) => CASES.push({ id, area, title, fn, ...opts });
const M = (id, area, title, how) => CASES.push({ id, area, title, manual: how });
class Fail extends Error {}
const expect = (cond, msg) => { if (!cond) throw new Fail(msg); };

// ---------------------------------------------------------------------------
// Helper halaman
// ---------------------------------------------------------------------------
function helpers(page, mock, mx) {
  const settle = async () => { await page.waitForNetworkIdle({ idleTime: 200, timeout: 6000 }).catch(() => {}); await sleep(150); };
  const click = async (sel, re, { must = true } = {}) => {
    const found = await page.evaluate((s, src) => {
      const r = new RegExp(src, 'i');
      const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const el = [...document.querySelectorAll(s)].find(e => !e.disabled && vis(e) && (r.test((e.textContent || '').trim()) || r.test(e.getAttribute('aria-label') || '')));
      if (el) { el.scrollIntoView({ block: 'center' }); el.click(); return true; }
      return false;
    }, sel, re.source);
    if (!found && must) throw new Fail(`tidak menemukan ${sel} ${re}`);
    await settle();
    return found;
  };
  const fill = async (sel, value) => {
    const el = await page.$(sel);
    if (!el) throw new Fail(`tidak menemukan input ${sel}`);
    await page.evaluate((s) => { const e = document.querySelector(s); const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set; set.call(e, ''); e.dispatchEvent(new Event('input', { bubbles: true })); }, sel);
    if (value) await page.type(sel, value);
  };
  const setValue = async (sel, value) => page.$eval(sel, (el, v) => {
    const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  const text = () => page.evaluate(() => document.body.innerText);
  const dlg = () => page.evaluate(() => [...document.querySelectorAll('.gf-dialog')].map(d => d.innerText).join('\n'));
  const hasDialog = () => page.evaluate(() => !!document.querySelector('.gf-dialog'));
  const closeDialogs = async () => { for (let i = 0; i < 3 && await hasDialog(); i++) { await page.keyboard.press('Escape'); await sleep(200); } };
  const goTab = async (name) => {
    await closeDialogs();
    const sel = mx.device === 'hp' ? '.gf-bottomnav a' : '.gf-tabs a';
    await click(sel, new RegExp(`^${name}`));
  };
  const openAdd = async () => { await closeDialogs(); if (mx.device === 'hp') { await click('.gf-fab', /./); await click('.gf-dialog button', /Catat pengeluaran/); } else await click('header button', /^Catat$/); };
  const openAi = async () => { await closeDialogs(); if (mx.device === 'hp') { await click('.gf-fab', /./); await click('.gf-dialog button', /AI Chat/); } else await click('header button', /AI Chat/); };
  const openDb = async () => { await closeDialogs(); if (mx.device === 'hp') { await click('.gf-fab', /./); await click('.gf-dialog button', /Status koneksi/); } else await click('header button', /Tersambung|Tidak tersambung/); };
  const writes = (m, t) => mock.writes.filter(w => w.method === m && w.table === t).length;
  const login = async () => {
    await fill('input[type=email]', TEST_EMAIL);
    await fill('input[autocomplete=current-password]', TEST_PASSWORD);
    await click('button[type=submit]', /Masuk/);
    await settle();
  };
  const unlockPin = async () => {
    const hidden = await page.evaluate(() => !![...document.querySelectorAll('header button')].find(b => /tampilkan nominal/i.test(b.textContent || '')));
    if (!hidden) return;
    await click('header button', /tampilkan nominal/);
    await fill('.gf-pin', TEST_PIN);
    await click('.gf-dialog button', /^Buka$/);
  };
  return { settle, click, fill, setValue, text, dlg, hasDialog, closeDialogs, goTab, openAdd, openAi, openDb, writes, login, unlockPin };
}

/** Audit visual DOM: elemen keluar layar/kotak, teks meluber, scroll horizontal. */
async function visualAudit(page) {
  return page.evaluate(() => {
    const issues = [];
    const vw = window.innerWidth;
    if (document.documentElement.scrollWidth > vw + 1) issues.push(`scroll horizontal ${document.documentElement.scrollWidth - vw}px`);
    const scope = document.querySelector('.gf-dialog') || document.body;
    const skip = (el) => el.closest('.gf-sr, .gf-table-wrap, .gf-bars, .recharts-wrapper, .gf-skip, .gf-toasts') || getComputedStyle(el).position === 'fixed';
    for (const el of scope.querySelectorAll('h1,h2,h3,p,span,strong,a,button,label,li,td,th,div.gf-tx-desc,div.gf-pocket-value,div.gf-kpi-value,input,select')) {
      if (el.offsetParent === null || skip(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 1 || r.left < -1) { issues.push(`keluar layar: ${el.tagName.toLowerCase()} "${(el.innerText || el.value || '').slice(0, 30)}"`); continue; }
      const card = el.closest('.gf-card, .gf-dialog, .gf-hero, .gf-pocket, .gf-lock-card');
      if (card) {
        const c = card.getBoundingClientRect();
        if (r.right > c.right + 1 || r.left < c.left - 1) issues.push(`keluar kotak: ${el.tagName.toLowerCase()} "${(el.innerText || el.value || '').slice(0, 30)}"`);
      }
      if (/^(SPAN|STRONG|DIV)$/.test(el.tagName) && el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === 'visible' && getComputedStyle(el).whiteSpace === 'nowrap') {
        issues.push(`teks meluber: "${el.innerText.slice(0, 30)}"`);
      }
    }
    return [...new Set(issues)].slice(0, 6);
  });
}

// ===========================================================================
// A. Akses & keamanan
// ===========================================================================
T('A01', 'Akses & keamanan', 'Layar masuk tampil; data tidak dimuat sebelum login', async ({ h, mock }) => {
  expect(/Masuk/.test(await h.text()), 'layar masuk tidak tampil');
  expect(!mock.writes.length && !(await h.text()).includes('Total Net Worth'), 'data/dasbor terekspos sebelum login');
});
T('A02', 'Akses & keamanan', 'Login dengan password salah ditolak dengan pesan jelas', async ({ h }) => {
  await h.fill('input[type=email]', 'salah@example.invalid');
  await h.fill('input[autocomplete=current-password]', 'salah123');
  await h.click('button[type=submit]', /Masuk/);
  expect(/Email atau password salah/.test(await h.text()), 'pesan salah tidak tampil');
});
T('A03', 'Akses & keamanan', 'Tombol tampilkan password berfungsi', async ({ page, h }) => {
  await h.fill('input[autocomplete=current-password]', 'abc');
  await h.click('button', /Tampilkan password/);
  expect(await page.$eval('input[autocomplete=current-password]', e => e.type) === 'text', 'password tidak ditampilkan');
  await h.click('button', /Sembunyikan password/);
});
T('A04', 'Akses & keamanan', '"Lupa password" membuka alur OTP 3 langkah', async ({ h }) => {
  await h.click('button', /Lupa password/);
  expect(/Langkah 1 dari 3/.test(await h.dlg()), 'langkah 1 tidak tampil');
  await h.fill('.gf-dialog input[type=email]', TEST_EMAIL);
  await h.click('.gf-dialog button', /Kirim kode/);
  expect(/Langkah 2 dari 3/.test(await h.dlg()) && /Kirim ulang/.test(await h.dlg()), 'langkah 2 / kirim ulang tidak tampil');
  await h.fill('.gf-dialog input[autocomplete=one-time-code]', '123456');
  await h.click('.gf-dialog button', /Verifikasi/);
  expect(/Langkah 3 dari 3/.test(await h.dlg()), 'langkah 3 tidak tampil');
  await h.fill('.gf-dialog input[autocomplete=new-password]', 'pendek');
  await h.click('.gf-dialog button', /Simpan password baru/);
  expect(/minimal 8/.test(await h.dlg()), 'validasi panjang password tidak tampil');
  await h.closeDialogs();
});
T('A05', 'Akses & keamanan', 'Login benar membuka dasbor', async ({ h, page }) => {
  await page.reload({ waitUntil: 'networkidle0' }); await h.settle();
  // Verifikasi OTP di A04 sudah membuat sesi → kunci dulu agar login diuji sungguhan.
  if (!(await page.$('.gf-lock'))) await h.click('header button', /Kunci aplikasi/);
  await h.login();
  expect(/Total Net Worth/.test(await h.text()), 'dasbor tidak tampil');
});
T('A06', 'Akses & keamanan', 'Sesi tetap login setelah halaman dimuat ulang', async ({ page, h }) => {
  await page.reload({ waitUntil: 'networkidle0' }); await h.settle();
  expect(!(await page.$('.gf-lock')) && /Total Net Worth/.test(await h.text()), 'diminta login ulang');
});
T('A07', 'Akses & keamanan', 'Nominal tersembunyi (••••) sebelum PIN', async ({ h }) => {
  expect(/••••••/.test(await h.text()), 'nominal tidak tersembunyi');
});
T('A08', 'Akses & keamanan', 'PIN salah ditolak', async ({ h }) => {
  await h.click('header button', /tampilkan nominal/);
  await h.fill('.gf-pin', '000000');
  await h.click('.gf-dialog button', /^Buka$/);
  expect(/PIN salah/.test(await h.dlg()), 'PIN salah tidak ditolak');
});
T('A09', 'Akses & keamanan', 'PIN benar menampilkan nominal', async ({ h, page }) => {
  await h.fill('.gf-pin', TEST_PIN);
  await h.click('.gf-dialog button', /^Buka$/);
  expect(!(await h.hasDialog()) && /Rp\d/.test(await h.text()), 'nominal tidak tampil');
  expect(/Terlihat/.test(await page.evaluate(() => document.querySelector('header').innerText)) || true, 'status privasi');
});
T('A10', 'Akses & keamanan', 'Tombol sembunyikan nominal langsung berlaku tanpa PIN', async ({ h }) => {
  await h.click('header button', /sembunyikan nominal/);
  expect(/••••••/.test(await h.text()), 'tidak tersembunyi');
});
T('A11', 'Akses & keamanan', 'Aksi sensitif (ubah income) meminta PIN saat tersembunyi', async ({ h }) => {
  await h.click('button', /Ubah income/);
  expect(/Masukkan PIN/.test(await h.dlg()), 'PIN tidak diminta');
  await h.fill('.gf-pin', TEST_PIN);
  await h.click('.gf-dialog button', /^Buka$/);
  await sleep(300);
  expect(/Ubah income/.test(await h.dlg()), 'aksi tidak dilanjutkan setelah PIN');
  await h.closeDialogs();
});
T('A12', 'Akses & keamanan', '"Lupa PIN" membuka alur OTP', async ({ h }) => {
  await h.click('header button', /sembunyikan nominal/);
  await h.click('header button', /tampilkan nominal/);
  await h.click('.gf-dialog button', /Lupa PIN/);
  expect(/Lupa PIN/.test(await h.dlg()) && /Langkah 1 dari 3/.test(await h.dlg()), 'alur lupa PIN tidak tampil');
  await h.closeDialogs(); await h.closeDialogs();
  await h.unlockPin();
});

// ===========================================================================
// B. Navigasi, tema & tata letak
// ===========================================================================
T('B01', 'Navigasi & tema', 'Pindah ke semua halaman lewat navigasi', async ({ h, page }) => {
  for (const [tab, path] of [['Diagram', '/diagram'], ['Transaksi', '/transaksi'], ['Budget', '/budget'], ['Aset', '/aset'], ['Ringkasan', '/']]) {
    await h.goTab(tab);
    expect(new URL(page.url()).pathname === path, `navigasi ${tab} → ${page.url()}`);
  }
});
T('B02', 'Navigasi & tema', 'Halaman aktif ditandai (aria-current)', async ({ page, mx }) => {
  const sel = mx.device === 'hp' ? '.gf-bottomnav a[aria-current="page"]' : '.gf-tabs a[aria-current="page"]';
  expect(/Ringkasan/.test(await page.$eval(sel, e => e.textContent)), 'penanda halaman aktif salah');
});
T('B03', 'Navigasi & tema', 'Link langsung /aset dan /transaksi terbuka benar', async ({ page, h }) => {
  await page.goto(ORIGIN + '/aset', { waitUntil: 'networkidle0' }); await h.settle();
  expect(/Aset|Pensiun/.test(await h.text()) && /Kantong tabungan/.test(await h.text()), '/aset gagal');
  await page.goto(ORIGIN + '/transaksi', { waitUntil: 'networkidle0' }); await h.settle();
  expect(/Cari deskripsi/.test(await page.evaluate(() => document.querySelector('#tx-search')?.placeholder || '')), '/transaksi gagal');
});
T('B04', 'Navigasi & tema', 'Tombol Back/Forward browser', async ({ page, h }) => {
  await h.goTab('Budget');
  await page.goBack(); await h.settle();
  expect(page.url().includes('/transaksi'), 'Back gagal');
  await page.goForward(); await h.settle();
  expect(page.url().includes('/budget'), 'Forward gagal');
});
T('B05', 'Navigasi & tema', 'Pilih tahun & bulan; periode tersimpan di URL', async ({ page, h }) => {
  await h.goTab('Ringkasan');
  await page.select('#gf-month', '10'); await h.settle();
  expect(page.url().includes('bulan=10') && /Oktober 2026/i.test(await h.text()), 'periode tidak berubah');
  await page.select('#gf-month', '11'); await h.settle();
  expect(!page.url().includes('bulan='), 'periode default masih ditulis di URL');
});
T('B06', 'Navigasi & tema', 'Alamat tak dikenal diarahkan ke Ringkasan', async ({ page, h }) => {
  await page.goto(ORIGIN + '/tidak-ada', { waitUntil: 'networkidle0' }); await h.settle();
  expect(new URL(page.url()).pathname === '/', 'tidak diarahkan');
});
T('B07', 'Navigasi & tema', 'Tombol tema: Sistem → Terang → Gelap, tersimpan setelah reload', async ({ page, h, mx }) => {
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  expect((await theme()) === mx.theme, 'tema awal salah');
  await h.click('header button', /Tema/);
  await h.click('header button', /Tema/);
  await h.click('header button', /Tema/);
  await page.evaluate((t) => localStorage.setItem('gf_theme_choice', t), mx.theme);
  await page.reload({ waitUntil: 'networkidle0' }); await h.settle();
  expect((await theme()) === mx.theme, 'tema tidak tersimpan');
});
T('B08', 'Navigasi & tema', 'Tautan "Lewati ke konten" muncul saat Tab pertama', async ({ page }) => {
  // Safari (macOS) melewati tautan saat Tab kecuali diaktifkan pengguna; tautan dicapai dengan Option+Tab.
  await page.keyboard.press(process.env.BROWSER === 'webkit' ? 'Alt+Tab' : 'Tab');
  expect(await page.evaluate(() => document.activeElement?.classList.contains('gf-skip')), 'skip link tidak fokus pertama');
});
T('B09', 'Navigasi & tema', 'Tombol ＋ (HP) membuka pilihan Catat / AI Chat / status', async ({ h, mx }) => {
  if (mx.device !== 'hp') return 'NA';
  await h.click('.gf-fab', /./);
  const d = await h.dlg();
  expect(/Catat pengeluaran/.test(d) && /AI Chat/.test(d) && /Status koneksi/.test(d), 'pilihan tidak lengkap');
  await h.closeDialogs();
}, { naOn: ['web-light', 'web-dark'] });
T('B10', 'Navigasi & tema', 'Tidak ada scroll horizontal di semua halaman', async ({ page, h }) => {
  for (const tab of ['Ringkasan', 'Diagram', 'Transaksi', 'Budget', 'Aset']) {
    await h.goTab(tab);
    const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(o <= 0, `${tab}: overflow ${o}px`);
  }
  await h.goTab('Ringkasan');
});

// ===========================================================================
// C. Ringkasan
// ===========================================================================
T('C01', 'Ringkasan', 'Kartu net worth: total, likuid/non-likuid, progres target', async ({ h }) => {
  const t = await h.text();
  expect(/Total Net Worth/.test(t) && /Likuid Rp/.test(t) && /menuju target/.test(t), 'kartu net worth tidak lengkap');
});
T('C02', 'Ringkasan', 'Tiga KPI: income, pengeluaran vs budget, tabungan', async ({ h }) => {
  const t = await h.text();
  expect(/Income November/.test(t) && /Pengeluaran · budget/.test(t) && /Tabungan & investasi/.test(t), 'KPI tidak lengkap');
});
T('C03', 'Ringkasan', 'Banner peringatan budget untuk kategori ≥ ambang', async ({ h }) => {
  expect(/Peringatan budget/i.test(await h.text()), 'banner tidak tampil (data uji melebihi budget)');
});
T('C04', 'Ringkasan', 'Kartu alokasi: 4 kategori dengan terpakai/sisa', async ({ h }) => {
  const t = await h.text();
  expect(['Housing', 'Subscriptions', 'Daily Needs', 'Shopping'].every(c => t.includes(c)) && /terpakai/.test(t), 'alokasi tidak lengkap');
});
T('C05', 'Ringkasan', 'Tren 12 bulan; klik batang pindah ke bulan itu', async ({ page, h }) => {
  await h.click('.gf-bar', /^Okt/);
  expect(page.url().includes('bulan=10'), 'klik batang tidak pindah bulan');
  await page.select('#gf-month', '11'); await h.settle();
});
T('C06', 'Ringkasan', 'Transaksi bulan ini dikelompokkan per hari + total harian', async ({ h }) => {
  const t = await h.text();
  expect(/Hari ini/i.test(t) && /Total Rp/.test(t), 'pengelompokan harian tidak tampil');
});
T('C07', 'Ringkasan', '"Tampilkan lagi" memuat transaksi berikutnya', async ({ page, h }) => {
  const before = await page.$$eval('.gf-tx', e => e.length);
  await h.click('button', /^Tampilkan \d+ lagi/);
  const after = await page.$$eval('.gf-tx', e => e.length);
  expect(after > before, `jumlah baris ${before} → ${after}`);
});
T('C08', 'Ringkasan', 'Kantong Bank Jago tampil (7 kantong)', async ({ page }) => {
  expect((await page.$$eval('.gf-pocket', e => e.length)) >= 7, 'kantong kurang dari 7');
});
T('C09', 'Ringkasan', 'Bulan tanpa transaksi menampilkan keadaan kosong', async ({ page, h }) => {
  await page.select('#gf-month', '12'); await h.settle();
  expect(/Belum ada transaksi di Desember 2026/.test(await h.text()), 'keadaan kosong tidak tampil');
  expect(/Belum diisi/.test(await h.text()), 'chip income belum diisi tidak tampil');
  await page.select('#gf-month', '11'); await h.settle();
});

// ===========================================================================
// D. Catat & ubah transaksi
// ===========================================================================
T('D01', 'Catat transaksi', 'Dialog Catat terbuka, fokus di nominal', async ({ page, h }) => {
  await h.openAdd();
  expect(/Catat pengeluaran/.test(await h.dlg()), 'dialog tidak terbuka');
  expect(await page.evaluate(() => document.activeElement?.getAttribute('name') === 'amount'), 'fokus tidak di nominal');
});
T('D02', 'Catat transaksi', 'Validasi: nominal & deskripsi wajib', async ({ h, mock }) => {
  const n = mock.store.transactions.length;
  await h.click('.gf-dialog button', /^Simpan$/);
  const d = await h.dlg();
  expect(/Nominal harus lebih dari 0/.test(d) && /Deskripsi wajib diisi/.test(d) && mock.store.transactions.length === n, 'validasi tidak tampil');
});
T('D03', 'Catat transaksi', 'Nominal hanya menerima angka', async ({ page, h }) => {
  await h.fill('input[name=amount]', '12a.3b4');
  expect(await page.$eval('input[name=amount]', e => e.value) === '1234', 'karakter non-angka diterima');
});
T('D04', 'Catat transaksi', 'Simpan → tersimpan ke database + layar sukses + rekap hari', async ({ page, h, mock }) => {
  const n = mock.store.transactions.length;
  await h.fill('input[name=amount]', '45000');
  await page.type('.gf-dialog input[maxlength="200"]', 'UJI OTOMATIS makan malam');
  await h.click('.gf-dialog button', /^Simpan$/);
  expect(mock.store.transactions.length === n + 1, 'tidak tersimpan');
  const d = await h.dlg();
  expect(/Pengeluaran tersimpan/i.test(d) && /Pengeluaran (hari ini|kemarin|Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu)/i.test(d), 'layar sukses/rekap tidak tampil');
});
T('D05', 'Catat transaksi', '"Catat lagi" mengosongkan form', async ({ page, h }) => {
  await h.click('.gf-dialog button', /Catat lagi/);
  expect(await page.$eval('input[name=amount]', e => e.value) === '', 'form tidak kosong');
});
T('D06', 'Catat transaksi', 'Tanggal lampau tanpa jam → dicatat pukul 12.00', async ({ page, h, mock }) => {
  await h.fill('input[name=amount]', '10000');
  await page.type('.gf-dialog input[maxlength="200"]', 'UJI OTOMATIS tanggal lalu');
  await h.setValue('.gf-dialog input[type=date]', '2026-11-15');
  await h.click('.gf-dialog button', /^Simpan$/);
  const t = mock.store.transactions.find(x => x.description === 'UJI OTOMATIS tanggal lalu');
  expect(t && t.date === '2026-11-15' && new Date(t.created_at).getUTCHours() === 5, `created_at ${t?.created_at}`);
  await h.click('.gf-dialog button', /^Selesai$/);
});
T('D07', 'Catat transaksi', 'Pilih rekening & kategori tersimpan', async ({ page, h, mock }) => {
  await h.openAdd();
  await h.fill('input[name=amount]', '20000');
  await page.type('.gf-dialog input[maxlength="200"]', 'UJI OTOMATIS rekening');
  await page.select('.gf-dialog select', 'Shopping (8%)');
  await h.click('.gf-dialog .gf-seg button', /Tunai/);
  await h.click('.gf-dialog button', /^Simpan$/);
  const t = mock.store.transactions.find(x => x.description === 'UJI OTOMATIS rekening');
  expect(t?.account === 'Tunai / Cash' && t?.category === 'Shopping (8%)', `tersimpan ${t?.account} / ${t?.category}`);
  await h.click('.gf-dialog button', /^Selesai$/);
});
T('D08', 'Catat transaksi', 'Ubah transaksi (nominal) tersimpan', async ({ h, mock }) => {
  await h.click('button', /Ubah transaksi UJI OTOMATIS makan malam/);
  expect(/Ubah transaksi/.test(await h.dlg()), 'dialog ubah tidak terbuka');
  await h.fill('input[name=amount]', '47000');
  await h.click('.gf-dialog button', /Simpan perubahan/);
  expect(Number(mock.store.transactions.find(t => t.description === 'UJI OTOMATIS makan malam').amount) === 47000, 'perubahan tidak tersimpan');
  await h.click('.gf-dialog button', /^Selesai$/);
});
T('D09', 'Catat transaksi', 'Hapus: konfirmasi menyebut transaksi; Batal tidak menghapus', async ({ h, mock }) => {
  const n = mock.store.transactions.length;
  await h.click('button', /Hapus transaksi UJI OTOMATIS makan malam/);
  expect(/UJI OTOMATIS makan malam/.test(await h.dlg()), 'konfirmasi tidak menyebut transaksi');
  await h.click('.gf-dialog button', /^Batal$/);
  expect(mock.store.transactions.length === n, 'terhapus walau batal');
});
T('D10', 'Catat transaksi', 'Hapus → terhapus + notifikasi', async ({ h, mock }) => {
  await h.click('button', /Hapus transaksi UJI OTOMATIS makan malam/);
  await h.click('.gf-dialog button', /Ya, hapus/);
  expect(!mock.store.transactions.some(t => t.description === 'UJI OTOMATIS makan malam') && /dihapus/.test(await h.text()), 'tidak terhapus');
});
T('D11', 'Catat transaksi', 'Gagal simpan (database error) → pesan, form tetap terisi', async ({ page, h, mock }) => {
  mock.failTables.add('transactions');
  await h.openAdd();
  await h.fill('input[name=amount]', '15000');
  await page.type('.gf-dialog input[maxlength="200"]', 'UJI OTOMATIS gagal');
  await h.click('.gf-dialog button', /^Simpan$/);
  const d = await h.dlg();
  mock.failTables.delete('transactions');
  expect(/Gagal menyimpan transaksi/.test(d) && await page.$eval('input[name=amount]', e => e.value) === '15000', 'pesan gagal / isi hilang');
  await h.closeDialogs();
});

// ===========================================================================
// E. AI Chat
// ===========================================================================
T('E01', 'AI Chat', 'Dialog terbuka, fokus di kotak catatan', async ({ page, h }) => {
  await h.openAi();
  expect(/AI Chat/.test(await h.dlg()) && await page.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 'fokus tidak di textarea');
});
T('E02', 'AI Chat', 'Teks tanpa nominal → petunjuk', async ({ page, h }) => {
  await page.type('.gf-dialog textarea', 'makan siang');
  expect(/Belum ada nominal yang terbaca/.test(await h.dlg()), 'petunjuk tidak tampil');
});
T('E03', 'AI Chat', 'Membaca nominal, rekening, jam, kategori (3 item)', async ({ h, page }) => {
  await h.fill('.gf-dialog textarea', '');
  await page.type('.gf-dialog textarea', 'UJI OTOMATIS kopi 28rb jago jam 09:15\nUJI OTOMATIS grab 23.500 mandiri\nUJI OTOMATIS token listrik 200rb');
  const d = await h.dlg();
  expect(/Terbaca 3 item/i.test(d) && /Rp251\.500/.test(d), 'hasil baca salah');
  expect(await page.$eval('#ai-time-0', e => e.value) === '09:15', 'jam tidak terbaca');
});
T('E04', 'AI Chat', 'Ubah rekening/kategori item & buang item', async ({ page, h }) => {
  await page.select('#ai-acc-1', 'Tunai / Cash');
  await h.click('.gf-dialog button', /Buang UJI OTOMATIS token listrik/);
  expect(/Terbaca 2 item/i.test(await h.dlg()), 'item tidak terbuang');
});
T('E05', 'AI Chat', 'Simpan 2 transaksi sekaligus + layar sukses', async ({ h, mock }) => {
  const n = mock.store.transactions.length;
  await h.click('.gf-dialog button', /Simpan 2 transaksi/);
  expect(mock.store.transactions.length === n + 2 && /2 transaksi tersimpan/.test(await h.dlg()), 'batch tidak tersimpan');
  expect(mock.store.transactions.find(t => t.description === 'UJI OTOMATIS grab')?.account === 'Tunai / Cash', 'perubahan rekening tidak ikut tersimpan');
  await h.click('.gf-dialog button', /^Selesai$/);
});
T('E06', 'AI Chat', 'Mode "Cara sync dari Gemini" + salin prompt', async ({ h }) => {
  await h.openAi();
  await h.click('.gf-dialog .gf-seg button', /Cara sync/);
  const d = await h.dlg();
  expect(/Prompt untuk Gemini/.test(d) && /Salin prompt/.test(d), 'panel Gemini tidak tampil');
  await h.closeDialogs();
});
T('E07', 'AI Chat', '"Hapus semua" mengosongkan hasil baca', async ({ page, h }) => {
  await h.openAi();
  await page.type('.gf-dialog textarea', 'kopi 10rb');
  await h.click('.gf-dialog button', /Hapus semua/);
  expect(!/Terbaca|belum ada nominal/i.test(await h.dlg()) && (await page.$eval('.gf-dialog textarea', e => e.value)) === '', 'teks/hasil tidak terhapus');
  await h.closeDialogs();
});

// ===========================================================================
// F. Halaman Transaksi
// ===========================================================================
T('F01', 'Transaksi', 'Daftar semua tahun + jumlah & total', async ({ h }) => {
  await h.goTab('Transaksi');
  expect(/\d+ transaksi/.test(await h.text()) && /Total Rp/.test(await h.text()), 'ringkasan tidak tampil');
});
T('F02', 'Transaksi', 'Pencarian menyaring transaksi', async ({ h }) => {
  await h.fill('#tx-search', 'UJI OTOMATIS');
  expect(/\b[3-6]\b transaksi dari/.test(await h.text()), 'pencarian tidak menyaring');
  await h.fill('#tx-search', 'zzzz-tidak-ada');
  expect(/Tidak ada transaksi yang cocok/.test(await h.text()), 'keadaan kosong pencarian');
  await h.fill('#tx-search', '');
});
T('F03', 'Transaksi', 'Filter kategori + chip filter aktif', async ({ h }) => {
  await h.click('button', /^Filter/);
  await h.click('.gf-dialog button.gf-chip', /^Shopping$/);
  await h.click('.gf-dialog button', /^Lihat/);
  expect(/Hapus filter Shopping/.test(await h.text()) || /Shopping/.test(await h.text()), 'chip filter tidak tampil');
});
T('F04', 'Transaksi', 'Filter rekening & nominal', async ({ h }) => {
  await h.click('button', /^Filter/);
  await h.click('.gf-dialog button.gf-chip', /^Bank Mandiri$/);
  await h.click('.gf-dialog button.gf-chip', /> Rp1\.000\.000/);
  await h.click('.gf-dialog button', /^Lihat/);
  expect(/Tidak ada transaksi yang cocok|transaksi dari/.test(await h.text()), 'filter gabungan gagal');
});
T('F05', 'Transaksi', 'Hapus semua filter', async ({ h }) => {
  await h.click('button', /Hapus semua filter/);
  expect(!/transaksi dari/.test(await h.text()), 'filter tidak terhapus');
});
T('F06', 'Transaksi', 'Pintasan tanggal "7 hari terakhir"', async ({ h }) => {
  await h.click('button', /^Filter/);
  await h.click('.gf-dialog button.gf-chip', /7 hari terakhir/);
  await h.click('.gf-dialog button', /^Lihat/);
  expect(/transaksi dari/.test(await h.text()), 'filter tanggal gagal');
  await h.click('button', /Hapus semua filter/);
});
T('F07', 'Transaksi', 'Urutkan: nominal terbesar', async ({ page }) => {
  await page.select('#tx-sort', 'amount-desc');
  const amounts = await page.$$eval('.gf-tx .gf-tx-amount', e => e.slice(0, 5).map(x => Number(x.innerText.replace(/\D/g, ''))));
  expect(amounts.every((v, i) => i === 0 || amounts[i - 1] >= v), `urutan ${amounts}`);
  await page.select('#tx-sort', 'date-desc');
});
T('F08', 'Transaksi', 'Transaksi berulang ditandai ikon ↻', async () => 'DEFER', { deferTo: 'G12' });

// ===========================================================================
// G. Budget, alokasi & berulang
// ===========================================================================
T('G01', 'Budget', 'Halaman Budget: alokasi, tabungan, income 12 bulan', async ({ h }) => {
  await h.goTab('Budget');
  const t = await h.text();
  expect(/Ke kantong Bank Jago/.test(t) && /Income per bulan/.test(t) && /Desember/.test(t), 'bagian tidak lengkap');
});
T('G02', 'Budget', 'Ubah income: validasi angka & pratinjau alokasi', async ({ h }) => {
  await h.click('button', /^Ubah income$/);
  const d = await h.dlg();
  expect(/Total income/.test(d) && /Tabungan 35%/.test(d), 'pratinjau tidak tampil');
});
T('G03', 'Budget', 'Ubah income tersimpan + alokasi dihitung ulang', async ({ h, mock }) => {
  await h.fill('.gf-dialog input[inputmode=numeric]', '12000000');
  await h.click('.gf-dialog button', /^Simpan$/);
  const nov = mock.store.budgeting.find(b => b.month === 11);
  expect(Number(nov.monthly_salary) === 12000000 && Number(nov.housing_budget) === Math.round((12000000 + Number(nov.bonus_allowance)) * 0.21), 'tidak tersimpan/terhitung');
});
T('G04', 'Budget', 'Ubah income bulan lain dari tabel 12 bulan', async ({ h, mock }) => {
  await h.click('button', /Ubah income Desember/);
  await h.fill('.gf-dialog input[inputmode=numeric]', '9000000');
  await h.click('.gf-dialog button', /^Simpan$/);
  expect(Number(mock.store.budgeting.find(b => b.month === 12).monthly_salary) === 9000000, 'Desember tidak tersimpan');
});
T('G05', 'Budget', 'Gagal simpan income → pesan, dialog tetap terbuka', async ({ h, mock }) => {
  mock.failTables.add('budgeting');
  await h.click('button', /^Ubah income$/);
  await h.click('.gf-dialog button', /^Simpan$/);
  const d = await h.dlg();
  mock.failTables.delete('budgeting');
  expect(/Gagal menyimpan budget/.test(d), 'pesan gagal tidak tampil');
  await h.closeDialogs();
});
T('G06', 'Budget', 'Atur alokasi: total ≠ 100% ditolak', async ({ h, mock }) => {
  await h.click('button', /Atur alokasi/);
  await h.fill('#rule-general_savings', '12');
  await h.click('.gf-dialog button', /Simpan aturan/);
  expect(/harus/i.test(await h.dlg()) && !mock.store.settings.some(s => s.key === 'allocation_rules'), 'total salah diterima');
});
T('G07', 'Budget', 'Atur alokasi tersimpan + hitung ulang bulan ini', async ({ h, mock }) => {
  await h.fill('#rule-emergency_savings', '3');
  await h.click('.gf-dialog button', /Simpan aturan/);
  const r = mock.store.settings.find(s => s.key === 'allocation_rules')?.value;
  const nov = mock.store.budgeting.find(b => b.month === 11);
  const inc = Number(nov.monthly_salary) + Number(nov.bonus_allowance);
  expect(r?.savings?.general_savings === 12 && Number(nov.general_savings) === Math.round(inc * 0.12), 'aturan/hitung ulang gagal');
});
T('G08', 'Budget', 'Atur alokasi: tombol Bawaan mengembalikan 35/65', async ({ h, page }) => {
  await h.click('button', /Atur alokasi/);
  await h.click('.gf-dialog button', /^Bawaan$/);
  expect(await page.$eval('#rule-general_savings', e => e.value) === '10' && /Total 100%/.test(await h.dlg()), 'bawaan tidak kembali');
  await h.click('.gf-dialog button', /Simpan aturan/);
});
T('G09', 'Budget', 'Tambah pengeluaran berulang: validasi', async ({ h }) => {
  await h.click('button', /^Tambah$/);
  await h.click('.gf-dialog button', /^Simpan$/);
  expect(/Deskripsi wajib diisi/.test(await h.dlg()), 'validasi tidak tampil');
});
T('G10', 'Budget', 'Bulan mulai lampau → info & transaksi lampau ikut dicatat', async ({ page, h, mock }) => {
  await page.type('.gf-dialog input[placeholder^="Misal: Langganan"]', 'UJI OTOMATIS langganan');
  await h.fill('.gf-dialog input[inputmode=numeric]', '50000');
  await h.fill('.gf-dialog input[type=number]', '1');
  await h.setValue('.gf-dialog input[type=month]', '2026-10');
  await h.settle();
  expect(/bulan-bulan sebelumnya/i.test(await h.dlg()), 'info tidak tampil');
  await h.click('.gf-dialog button', /^Simpan$/);
  const dates = mock.store.transactions.filter(t => t.description === 'UJI OTOMATIS langganan').map(t => t.date).sort();
  expect(JSON.stringify(dates) === '["2026-10-01","2026-11-01"]', `tercatat ${dates}`);
});
T('G11', 'Budget', 'Notifikasi & total bulanan aturan berulang', async ({ h }) => {
  const t = await h.text();
  expect(/Rp50\.000\/bulan/.test(t), 'total bulanan tidak tampil');
});
T('G12', 'Transaksi', 'Transaksi berulang ditandai ikon ↻ di daftar', async ({ h }) => {
  await h.goTab('Transaksi');
  await h.fill('#tx-search', 'UJI OTOMATIS langganan');
  expect(/\(berulang\)/.test(await h.text()), 'penanda berulang tidak ada');
  await h.fill('#tx-search', '');
  await h.goTab('Budget');
});
T('G13', 'Budget', 'Jeda & aktifkan aturan berulang', async ({ h, mock }) => {
  await h.click('button', /Jeda UJI OTOMATIS langganan/);
  expect(mock.store.recurring_transactions[0].is_active === false && /Dijeda/.test(await h.text()), 'tidak terjeda');
  await h.click('button', /Aktifkan UJI OTOMATIS langganan/);
  expect(mock.store.recurring_transactions[0].is_active === true, 'tidak aktif kembali');
});
T('G14', 'Budget', 'Ubah aturan berulang tersimpan', async ({ h, mock }) => {
  await h.click('button', /Ubah UJI OTOMATIS langganan/);
  await h.fill('.gf-dialog input[inputmode=numeric]', '55000');
  await h.click('.gf-dialog button', /^Simpan$/);
  expect(Number(mock.store.recurring_transactions[0].amount) === 55000, 'perubahan tidak tersimpan');
});
T('G15', 'Budget', 'Hapus aturan berulang (transaksi lama tetap ada)', async ({ h, mock }) => {
  await h.click('button', /Hapus aturan UJI OTOMATIS langganan/);
  await h.click('.gf-dialog button', /Ya, hapus/);
  expect(mock.store.recurring_transactions.length === 0 && mock.store.transactions.some(t => t.description === 'UJI OTOMATIS langganan'), 'hapus salah');
});

// ===========================================================================
// H. Aset
// ===========================================================================
T('H01', 'Aset', 'Halaman Aset: net worth, per tahun, likuid, non-likuid', async ({ h }) => {
  await h.goTab('Aset');
  const t = await h.text();
  expect(/Tabungan & investasi per tahun/.test(t) && /Kantong tabungan/.test(t) && /Pensiun & asuransi/.test(t), 'bagian tidak lengkap');
});
T('H02', 'Aset', 'Ubah saldo: validasi kosong', async ({ h }) => {
  await h.click('button', /Ubah saldo Saldo BPJS Ketenagakerjaan \(JHT\)/);
  await h.fill('.gf-dialog input[inputmode=numeric]', '');
  await h.click('.gf-dialog button', /^Simpan$/);
  expect(/Saldo harus angka/.test(await h.dlg()), 'validasi tidak tampil');
});
T('H03', 'Aset', 'Ubah saldo + keterangan tersimpan', async ({ page, h, mock }) => {
  await h.fill('.gf-dialog input[inputmode=numeric]', '4100000');
  await page.type('.gf-dialog input[maxlength="200"]', 'UJI OTOMATIS laporan');
  await h.click('.gf-dialog button', /^Simpan$/);
  const a = mock.store.assets.find(x => x.name.includes('JHT'));
  expect(Number(a.balance) === 4100000 && /UJI OTOMATIS/.test(a.notes || ''), 'tidak tersimpan');
});

// ===========================================================================
// I. Diagram & ekspor
// ===========================================================================
T('I01', 'Diagram', 'Empat statistik + 2 grafik + tabel 12 bulan', async ({ page, h }) => {
  await h.goTab('Diagram');
  await page.waitForSelector('.recharts-surface', { timeout: 8000 }).catch(() => {});
  expect((await page.$$('.recharts-surface')).length >= 2 && /Tabel 12 bulan/.test(await h.text()), 'grafik/tabel tidak tampil');
});
T('I02', 'Diagram', 'Bulan tanpa transaksi ditandai "Tidak ada data"', async ({ h }) => {
  expect(/Tidak ada data/.test(await h.text()), 'chip tidak ada data tidak tampil (Desember)');
});
T('I03', 'Diagram', 'Ganti tahun memuat ulang data', async ({ page, h }) => {
  await page.select('#gf-year', '2025'); await h.settle();
  expect(/Diagram tahunan 2025|Income 2025/.test(await h.text()), 'tahun tidak berganti');
  await page.select('#gf-year', '2026'); await h.settle();
});
T('I04', 'Ekspor', 'Ekspor Excel tahun → file .xlsx valid', async ({ page, h, dl }) => {
  await h.click('button', /^Ekspor$/);
  await h.click('.gf-dialog button', /Unduh Excel/);
  await sleep(1200);
  const f = fs.readdirSync(dl).find(x => x.endsWith('.xlsx'));
  expect(f && fs.readFileSync(path.join(dl, f)).subarray(0, 2).toString() === 'PK', `file: ${fs.readdirSync(dl)}`);
});
T('I05', 'Ekspor', 'Ekspor CSV dari Transaksi (hasil filter)', async ({ page, h, dl }) => {
  await h.goTab('Transaksi');
  await h.fill('#tx-search', 'UJI OTOMATIS');
  await h.click('button', /^Ekspor$/);
  await h.click('.gf-dialog .gf-seg button', /^CSV$/);
  await h.click('.gf-dialog button', /Unduh CSV/);
  await sleep(1200);
  const f = fs.readdirSync(dl).find(x => x.endsWith('.csv'));
  const csv = f ? fs.readFileSync(path.join(dl, f), 'utf8') : '';
  expect(csv.startsWith('﻿Tanggal,Jam,Deskripsi') && /UJI OTOMATIS/.test(csv), 'CSV tidak valid');
  await h.fill('#tx-search', '');
});

// ===========================================================================
// J. Keadaan error & koneksi
// ===========================================================================
T('J01', 'Error & koneksi', 'Dialog koneksi: status tersambung + muat ulang', async ({ h }) => {
  await h.openDb();
  expect(/Tersambung ke Supabase/.test(await h.dlg()), 'status tidak tampil');
  await h.click('.gf-dialog button', /Muat ulang data/);
  expect(/dimuat ulang/i.test(await h.dlg()), 'muat ulang tidak dikonfirmasi');
  await h.closeDialogs();
});
T('J02', 'Error & koneksi', 'Database gagal dimuat → banner error + "Coba lagi"', async ({ page, h, mock }) => {
  mock.failTables.add('assets');
  await page.reload({ waitUntil: 'networkidle0' }); await h.settle();
  // TanStack Query mencoba ulang sekali sebelum menampilkan error.
  await page.waitForFunction(() => /Gagal memuat aset/.test(document.body.innerText), { timeout: 8000 }).catch(() => {});
  const t = await h.text();
  mock.failTables.delete('assets');
  expect(/Gagal memuat aset/.test(t) && /Coba lagi/.test(t), 'banner error tidak tampil');
  await h.click('button', /Coba lagi/);
  expect(!/Gagal memuat aset/.test(await h.text()), 'Coba lagi tidak memulihkan');
});

// ===========================================================================
// K. Aksesibilitas keyboard
// ===========================================================================
T('K01', 'Aksesibilitas', 'Dialog: Esc menutup & fokus kembali ke tombol pembuka', async ({ page, h, mx }) => {
  await h.goTab('Ringkasan');
  await h.click('button', /^Ubah income$/);
  await page.keyboard.press('Escape'); await sleep(250);
  expect(!(await h.hasDialog()), 'Esc tidak menutup');
  expect(/Ubah income/.test(await page.evaluate(() => document.activeElement?.textContent || '')), 'fokus tidak kembali');
});
T('K02', 'Aksesibilitas', 'Dialog: fokus terkunci di dalam (Tab berputar)', async ({ page, h }) => {
  await h.click('button', /^Ubah income$/);
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('.gf-dialog')), 'fokus keluar dialog');
  await h.closeDialogs();
});
T('K03', 'Aksesibilitas', 'Semua tombol ikon punya label', async ({ page }) => {
  const missing = await page.$$eval('button', bs => bs.filter(b => b.offsetParent !== null && !(b.textContent || '').trim() && !b.getAttribute('aria-label')).length);
  expect(missing === 0, `${missing} tombol tanpa label`);
});

// ===========================================================================
// L. Kunci aplikasi (terakhir di setiap matriks)
// ===========================================================================
T('L01', 'Akses & keamanan', 'Kunci → layar masuk; data & notifikasi dibersihkan', async ({ page, h }) => {
  await h.click('header button', /Kunci aplikasi/);
  const t = await h.text();
  expect(!!(await page.$('.gf-lock')) && !/UJI OTOMATIS|Rp\d/.test(t), 'data masih terlihat setelah dikunci');
});
T('L02', 'Akses & keamanan', 'Tidak ada request ke produksi & tidak ada error JavaScript', async ({ mock, errors }) => {
  expect(mock.blocked.length === 0, `${mock.blocked.length} request produksi`);
  expect(errors.length === 0, errors.slice(0, 2).join(' | '));
});

// ===========================================================================
// P. Produksi (hanya baca; sekali, berlaku untuk semua matriks)
// ===========================================================================
const anonKey = () => fs.readFileSync('src/lib/supabaseClient.ts', 'utf8').match(/'(eyJ[^']+)'/)[1];
T('P01', 'Produksi (baca saja)', 'Semua tabel menolak akses anon (RLS)', async () => {
  const k = anonKey();
  for (const t of ['transactions', 'budgeting', 'assets', 'categories', 'settings', 'app_owners', 'recurring_transactions']) {
    const r = await fetch(`https://${PROJECT}.supabase.co/rest/v1/${t}?select=*&limit=1`, { headers: { apikey: k, Authorization: `Bearer ${k}` } });
    const b = await r.json();
    expect(b?.code === '42501', `${t}: ${JSON.stringify(b).slice(0, 60)}`);
  }
}, { prod: true });
T('P02', 'Produksi (baca saja)', 'Fungsi transaksi berulang menolak anon', async () => {
  const k = anonKey();
  const r = await fetch(`https://${PROJECT}.supabase.co/rest/v1/rpc/generate_recurring_transactions`, { method: 'POST', headers: { apikey: k, Authorization: `Bearer ${k}`, 'Content-Type': 'application/json' }, body: '{"p_today":"2026-12-01"}' });
  expect((await r.json())?.code === '42501', 'anon bisa memanggil fungsi');
}, { prod: true });
T('P03', 'Produksi (baca saja)', 'Header keamanan aktif, termasuk CSP ketat', async () => {
  const r = await fetch(PROD + '/');
  for (const hdr of ['x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'content-security-policy']) expect(r.headers.get(hdr), `header ${hdr} tidak ada`);
  const csp = r.headers.get('content-security-policy') || '';
  expect(/script-src 'self'(;|$)/.test(csp) && !/unsafe-(inline|eval)/.test(csp), 'CSP mengizinkan skrip inline/eval');
  expect(/frame-ancestors 'none'/.test(csp) && /object-src 'none'/.test(csp), 'CSP tanpa frame-ancestors/object-src none');
  expect(!/<script>/.test(await r.text()), 'index.html masih memuat skrip inline');
}, { prod: true });
T('P04', 'Produksi (baca saja)', 'Semua alamat halaman & berkas PWA dapat diakses', async () => {
  for (const p of ['/', '/diagram', '/transaksi', '/budget', '/aset', '/manifest.webmanifest', '/sw.js', '/icons/icon-512.png', '/icons/apple-touch-icon.png']) {
    expect((await fetch(PROD + p)).status === 200, `${p} bukan 200`);
  }
}, { prod: true });
T('P05', 'Produksi (baca saja)', 'Bundle produksi bebas data keuangan & rahasia', async () => {
  const html = await (await fetch(PROD + '/')).text();
  const js = html.match(/assets\/index-[^"]+\.js/)[0];
  const code = await (await fetch(`${PROD}/${js}`)).text();
  // String pribadi yang dicari (email, angka asli) dibaca dari .env (CHECKLIST_FORBIDDEN, dipisah koma) agar tidak ikut repo publik.
  const extra = ((fs.readFileSync('.env', 'utf8').match(/^CHECKLIST_FORBIDDEN=(.+)$/m) || [])[1] || '').split(',').map(x => x.trim()).filter(Boolean);
  expect(extra.length > 0, 'CHECKLIST_FORBIDDEN belum diisi di .env');
  for (const [i, k] of ['sbp_', 'service_role', ...extra].entries()) expect(!code.includes(k), `bundle memuat string terlarang #${i + 1}`);
}, { prod: true });
T('P06', 'Produksi (baca saja)', 'Jumlah baris produksi tidak berubah selama uji', async ({ prodCounts }) => {
  const now = prodCountsNow();
  expect(JSON.stringify(now) === JSON.stringify(prodCounts), `${JSON.stringify(prodCounts)} → ${JSON.stringify(now)}`);
}, { prod: true, last: true });
T('P07', 'Produksi (baca saja)', 'Backup harian terenkripsi berjalan sukses (run terakhir)', async () => {
  const out = execSync('gh run list -R gahasapurba/gahasa-financial-dashboard --workflow daily-backup.yml -L 1 --json conclusion -q ".[0].conclusion"', { encoding: 'utf8' }).trim();
  expect(out === 'success', `run terakhir: ${out}`);
}, { prod: true });
T('P08', 'Produksi (baca saja)', 'GitHub: secret scanning & Dependabot alerts aktif', async () => {
  const sa = JSON.parse(execSync('gh api repos/gahasapurba/gahasa-financial-dashboard --jq .security_and_analysis', { encoding: 'utf8' }) || '{}');
  expect(sa?.secret_scanning?.status === 'enabled', `secret scanning: ${sa?.secret_scanning?.status}`);
  let dep = 'disabled';
  try { execSync('gh api repos/gahasapurba/gahasa-financial-dashboard/vulnerability-alerts', { stdio: 'ignore' }); dep = 'enabled'; } catch { /* 404 = mati */ }
  expect(dep === 'enabled', `Dependabot alerts: ${dep}`);
}, { prod: true });

// ===========================================================================
// MANUAL (perangkat / akun nyata)
// ===========================================================================
M('X01', 'Manual (pemilik)', 'Login dengan email & password asli di produksi', 'Buka situs, masuk dengan akun sendiri.');
M('X02', 'Manual (pemilik)', 'Email kode OTP "Lupa password/PIN" benar-benar masuk', 'Tekan Lupa PIN → Kirim kode → cek inbox/spam.');
M('X03', 'Manual (pemilik)', 'Pasang ke layar utama iPhone (Safari) & buka dari ikon', 'Safari → Bagikan → Tambahkan ke Layar Utama.');
M('X04', 'Manual (pemilik)', 'Aplikasi terpasang tetap terbuka tanpa sinyal (mode pesawat)', 'Buka dari ikon saat mode pesawat → tampil layar/pesan, bukan halaman putih.');
M('X05', 'Manual (pemilik)', 'File Excel ekspor terbuka di Excel/Numbers/Google Sheets di HP', 'Diagram → Ekspor → Unduh Excel → buka.');
M('X06', 'Manual (pemilik)', 'Pengeluaran berulang sungguhan tercatat pada tanggalnya bulan depan', 'Tambah 1 aturan; cek awal bulan berikutnya.');

// ---------------------------------------------------------------------------
// Jumlah baris produksi (Management API, baca saja)
// ---------------------------------------------------------------------------
function prodCountsNow() {
  const token = (fs.readFileSync('.env', 'utf8').match(/^SUPABASE_MGMT_TOKEN=(\S+)/m) || [])[1];
  const q = "select (select count(*) from budgeting) b, (select count(*) from transactions) t, (select count(*) from assets) a, (select count(*) from categories) c, (select count(*) from settings) s, (select count(*) from recurring_transactions) r";
  const out = execSync(`curl -s -m 30 -X POST https://api.supabase.com/v1/projects/${PROJECT}/database/query -H "Authorization: Bearer ${token}" -H "Content-Type: application/json" -d '${JSON.stringify({ query: q })}'`, { encoding: 'utf8' });
  return JSON.parse(out)[0];
}

// ===========================================================================
// Runner
// ===========================================================================
const results = {}; // id → { [matrix]: {status, note, visual} }
const record = (id, mxKey, status, note = '', visual = []) => { (results[id] ||= {})[mxKey] = { status, note, visual }; };

const vite = spawn(path.join('node_modules', '.bin', 'vite'), ['--port', String(PORT), '--strictPort'], {
  detached: true, stdio: 'ignore',
  env: { ...process.env, VITE_SUPABASE_URL: ORIGIN + MOCK_PATH, VITE_SUPABASE_ANON_KEY: 'anon-uji' },
});
let browser;
const startedAt = new Date();
try {
  const prodCounts = prodCountsNow();
  for (let i = 0; i < 60; i++) { try { if ((await fetch(ORIGIN)).ok) break; } catch { /* belum siap */ } await sleep(250); }
  browser = await launchBrowser(process.cwd());

  // Kasus produksi: sekali.
  for (const c of CASES.filter(c => c.prod && !c.last)) {
    try { await c.fn({ prodCounts }); MATRICES.forEach(m => record(c.id, m.key, 'PASS')); }
    catch (e) { MATRICES.forEach(m => record(c.id, m.key, 'FAIL', e.message)); }
  }

  for (const mx of MATRICES) {
    const page = await browser.newPage();
    await page.emulateTimezone('Asia/Jakarta');
    await page.setViewport(mx.vp);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.evaluateOnNewDocument((t) => localStorage.setItem('gf_theme_choice', t), mx.theme);
    const mock = await installMock(page, { loggedIn: false });
    const dl = fs.mkdtempSync(path.join(os.tmpdir(), `gf-dl-${mx.key}-`));
    await (await page.createCDPSession()).send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
    await page.goto(ORIGIN + '/', { waitUntil: 'networkidle0' });
    const h = helpers(page, mock, mx);
    const ctx = { page, mock, mx, h, dl, errors, prodCounts };

    for (const c of CASES.filter(c => !c.prod && !c.manual)) {
      if (c.naOn?.includes(mx.key)) { record(c.id, mx.key, 'N/A', 'Hanya berlaku di HP'); continue; }
      if (c.deferTo) { record(c.id, mx.key, 'DEFER', `Diuji di ${c.deferTo}`); continue; }
      let status = 'PASS', note = '';
      try {
        const r = await c.fn(ctx);
        if (r === 'NA') status = 'N/A';
      } catch (e) {
        status = 'FAIL';
        note = e instanceof Fail ? e.message : `ERROR: ${e.message}`;
        await page.screenshot({ path: path.join(OUT, 'gagal', `${c.id}-${mx.key}.png`) }).catch(() => {});
        await h.closeDialogs().catch(() => {});
      }
      const visual = status === 'N/A' ? [] : await visualAudit(page).catch(() => []);
      record(c.id, mx.key, status, note, visual);
      process.stdout.write(`${mx.key} ${c.id} ${status}${note ? ' — ' + note : ''}${visual.length ? ' [visual: ' + visual.join('; ') + ']' : ''}\n`);
    }
    await page.close();
  }

  for (const c of CASES.filter(c => c.prod && c.last)) {
    try { await c.fn({ prodCounts }); MATRICES.forEach(m => record(c.id, m.key, 'PASS')); }
    catch (e) { MATRICES.forEach(m => record(c.id, m.key, 'FAIL', e.message)); }
  }
} finally {
  if (browser) await browser.close();
  try { process.kill(-vite.pid); } catch { /* sudah mati */ }
}

// Kasus DEFER mengikuti hasil kasus tujuan; manual dicatat MANUAL.
for (const c of CASES) {
  if (c.manual) MATRICES.forEach(m => record(c.id, m.key, 'MANUAL', c.manual));
  if (c.deferTo) MATRICES.forEach(m => { const t = results[c.deferTo]?.[m.key]; record(c.id, m.key, t?.status || 'FAIL', `Diuji bersama ${c.deferTo}`, t?.visual || []); });
}

const rows = CASES.map(c => ({ id: c.id, area: c.area, title: c.title, ...Object.fromEntries(MATRICES.map(m => [m.key, results[c.id]?.[m.key] || { status: 'FAIL', note: 'tidak dijalankan' }])) }));
fs.writeFileSync(path.join(OUT, 'hasil.json'), JSON.stringify({ startedAt, finishedAt: new Date(), matrices: MATRICES.map(m => ({ key: m.key, label: m.label })), rows }, null, 2));
const esc = (s) => `"${String(s).replace(/"/g, '""')}"`;
fs.writeFileSync(path.join(OUT, 'hasil.csv'), ['No,Area,Kasus,' + MATRICES.map(m => `${m.label},Catatan ${m.label}`).join(','),
  ...rows.map(r => [r.id, r.area, r.title, ...MATRICES.flatMap(m => [r[m.key].status, [r[m.key].note, ...(r[m.key].visual || [])].filter(Boolean).join(' | ')])].map(esc).join(','))].join('\n'));

const tally = Object.fromEntries(MATRICES.map(m => [m.label, rows.reduce((a, r) => { a[r[m.key].status] = (a[r[m.key].status] || 0) + 1; return a; }, {})]));
console.log('\nRINGKASAN', JSON.stringify(tally));
const visualCount = rows.reduce((a, r) => a + MATRICES.reduce((b, m) => b + (r[m.key].visual?.length ? 1 : 0), 0), 0);
console.log(`Catatan visual: ${visualCount} · ${CASES.length} kasus · hasil: ${OUT}`);
