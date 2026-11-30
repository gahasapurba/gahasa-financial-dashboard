// Rekam (atau bandingkan) teks setiap layar aplikasi dengan sesi & Supabase tiruan.
// Dipakai untuk memastikan refactor tidak mengubah apa yang dilihat pengguna.
// Tidak pernah menyentuh produksi (request *.supabase.co diblokir).
//
//   npm i --no-save puppeteer-core
//   node e2e/snapshot.mjs record  <folder>        # simpan snapshots.json + screenshot
//   node e2e/snapshot.mjs compare <folder-dasar> [<folder-baru>]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { installMock, MOCK_PATH, TEST_PASSWORD } from './mock-supabase.mjs';
import { TEST_EMAIL, TEST_PIN } from './fixtures.mjs';

const [mode = 'record', dirA, dirB] = process.argv.slice(2);
if (!['record', 'compare'].includes(mode) || !dirA) {
  console.error('Pakai: node e2e/snapshot.mjs record <folder> | compare <folder-dasar> [<folder-baru>]');
  process.exit(2);
}
const outDir = mode === 'record' ? dirA : (dirB || fs.mkdtempSync(path.join(os.tmpdir(), 'gf-snap-')));
fs.mkdirSync(outDir, { recursive: true });

const PORT = 5191;
const ORIGIN = `http://localhost:${PORT}`;

export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const sys = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(sys)) return sys;
  const base = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  for (const d of (fs.existsSync(base) ? fs.readdirSync(base) : []).filter(d => /^chromium-\d+$/.test(d)).sort().reverse()) {
    const p = path.join(base, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome tidak ditemukan. Set CHROME_PATH.');
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const snapshots = {};
const problems = [];

async function settle(page) {
  await page.waitForNetworkIdle({ idleTime: 250, timeout: 8000 }).catch(() => {});
  await sleep(150);
}
async function text(page) {
  return page.evaluate(() => document.body.innerText.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim());
}
async function snap(page, name) {
  await settle(page);
  snapshots[name] = await text(page);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: true });
}
async function clickText(page, selector, pattern) {
  const ok = await page.evaluate((sel, src, flags) => {
    const re = new RegExp(src, flags);
    const el = [...document.querySelectorAll(sel)].find(e => re.test(e.textContent || '') || re.test(e.getAttribute('title') || ''));
    if (el) { el.scrollIntoView({ block: 'center' }); el.click(); return true; }
    return false;
  }, selector, pattern.source, pattern.flags);
  if (!ok) problems.push(`tidak menemukan ${selector} ${pattern}`);
  await settle(page);
  return ok;
}
async function typeInto(page, selector, value, { clear = true } = {}) {
  const el = await page.$(selector);
  if (!el) { problems.push(`tidak menemukan input ${selector}`); return; }
  await el.focus();
  if (clear) {
    // Klik tiga kali tidak menyorot seluruh isi input email (berhenti di '@'/'.'),
    // jadi hapus karakter demi karakter.
    const len = await el.evaluate(e => String(e.value).length);
    // Kursor ke akhir seluruh teks (End di textarea hanya ke akhir baris;
    // setSelectionRange tidak didukung input email → pakai End).
    const moved = await el.evaluate(e => { try { e.setSelectionRange(e.value.length, e.value.length); return true; } catch { return false; } });
    if (!moved) await page.keyboard.press('End');
    for (let i = 0; i < len; i++) await page.keyboard.press('Backspace');
  }
  await el.type(value);
}

const vite = spawn(path.join('node_modules', '.bin', 'vite'), ['--port', String(PORT), '--strictPort'], {
  detached: true, stdio: 'ignore',
  env: { ...process.env, VITE_SUPABASE_URL: ORIGIN + MOCK_PATH, VITE_SUPABASE_ANON_KEY: 'anon-uji' },
});
const stopVite = () => { try { process.kill(-vite.pid); } catch { /* sudah mati */ } };

let browser;
let mockInfo = [];
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(ORIGIN)).ok) break; } catch { /* belum siap */ }
    await sleep(250);
  }
  browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });

  // ===== Desktop =====
  const page = await browser.newPage();
  await page.emulateTimezone('Asia/Jakarta');
  await page.setViewport({ width: 1366, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', async d => { snapshots[`dialog-${Object.keys(snapshots).length}`] = d.message(); await d.accept(); });
  const mock = await installMock(page, { loggedIn: false });

  await page.goto(ORIGIN + '/', { waitUntil: 'networkidle0' });
  await snap(page, '01-terkunci');

  await typeInto(page, 'input[type=email]', 'salah@example.invalid');
  await typeInto(page, 'input[autocomplete=current-password]', 'salah');
  await clickText(page, 'button[type=submit]', /Buka Kunci/);
  await snap(page, '02-login-salah');

  await typeInto(page, 'input[type=email]', TEST_EMAIL);
  await typeInto(page, 'input[autocomplete=current-password]', TEST_PASSWORD);
  await clickText(page, 'button[type=submit]', /Buka Kunci/);
  await snap(page, '03-dashboard-tersembunyi');

  await clickText(page, 'button', /Buka Nominal/);
  await typeInto(page, '.modal-backdrop input', '000000');
  await clickText(page, '.modal-backdrop button[type=submit]', /.*/);
  await snap(page, '04-pin-salah');
  await typeInto(page, '.modal-backdrop input', TEST_PIN);
  await clickText(page, '.modal-backdrop button[type=submit]', /.*/);
  await snap(page, '05-dashboard-terbuka');

  await clickText(page, 'a, button', /Rangkuman & Diagram Tahunan/);
  await snap(page, '06-analitik');
  await clickText(page, 'a, button', /Spending Tracker/);
  await snap(page, '07-transaksi');
  await typeInto(page, 'input[placeholder="Cari transaksi..."]', 'Kopi uji #1');
  await snap(page, '08-transaksi-cari');
  await typeInto(page, 'input[placeholder="Cari transaksi..."]', '');
  await clickText(page, 'button', /Multi-Filter/);
  await snap(page, '08b-filter-panel');
  await clickText(page, 'button', /^\s*Shopping\s*$/);
  await snap(page, '08c-filter-kategori');
  await clickText(page, 'button', /Reset Semua Filter/);
  await clickText(page, 'th', /Nominal/i);
  await snap(page, '08d-sort-nominal');
  await clickText(page, 'button', /Berikutnya/);
  await snap(page, '08e-halaman-2');
  await clickText(page, 'th', /Tanggal/i);
  await clickText(page, 'th', /Tanggal/i);
  await clickText(page, 'a, button', /Budgeting & Tabungan/);
  await snap(page, '09-budget');
  await clickText(page, 'button', /Ubah Income/);
  await snap(page, '10-budget-edit');
  {
    const bonus = (await page.$$('input[type=number]'))[1];
    if (bonus) {
      const len = await bonus.evaluate(e => String(e.value).length);
      await bonus.focus(); await page.keyboard.press('End');
      for (let i = 0; i < len; i++) await page.keyboard.press('Backspace');
      await bonus.type('750000');
    } else problems.push('tidak menemukan input bonus');
  }
  await clickText(page, 'button', /Simpan & Recalculate/);
  await snap(page, '11-budget-tersimpan');
  await clickText(page, 'a, button', /Portofolio Aset & Pensiun/);
  await snap(page, '12-aset');

  await clickText(page, 'a, button', /Dashboard Ringkasan/);
  await clickText(page, 'button', /^\s*Catat\s*$/);
  await snap(page, '13-catat-modal');
  await typeInto(page, 'input[placeholder="0"]', '45000');
  await typeInto(page, 'input[placeholder^="Contoh: Food"]', 'UJI OTOMATIS makan malam');
  await clickText(page, '.modal-backdrop button[type=submit]', /.*/);
  await snap(page, '14-catat-sukses');
  await clickText(page, 'button', /Selesai & Tutup/);

  await clickText(page, 'button', /AI Chat/);
  await snap(page, '15-ai-chat');
  await typeInto(page, 'textarea', 'Kopi uji 44rb jago jam 14:30\nGrab 13.100 mandiri');
  await snap(page, '16-ai-chat-parse');
  await clickText(page, '.modal-backdrop button', /Cara Sync dari Gemini Web/);
  await snap(page, '16b-ai-chat-gemini-sync');
  await clickText(page, '.modal-backdrop button', /AI Quick Chat/);
  await typeInto(page, 'textarea', 'UJI OTOMATIS kopi 44rb jago jam 14:30\nUJI OTOMATIS grab 13.100 mandiri');
  await clickText(page, '.modal-backdrop button', /^\s*Simpan 2 Transaksi\s*$/);
  await snap(page, '16c-ai-chat-sukses');
  await clickText(page, '.modal-backdrop button', /Selesai & Tutup/);

  // Edit & hapus transaksi uji (hanya baris bertanda UJI OTOMATIS)
  await clickText(page, 'a, button', /Spending Tracker/);
  await typeInto(page, 'input[placeholder="Cari transaksi..."]', 'UJI OTOMATIS makan malam');
  await settle(page);
  const rowButton = async (title) => page.evaluate((t) => {
    const rows = [...document.querySelectorAll('tr')].filter(r => r.textContent.includes('UJI OTOMATIS makan malam'));
    if (rows.length !== 1) return `baris uji: ${rows.length}`;
    const b = rows[0].querySelector(`button[title="${t}"]`);
    if (!b) return 'tombol tidak ada';
    b.click();
    return 'ok';
  }, title);
  const e1 = await rowButton('Edit Transaksi');
  if (e1 !== 'ok') problems.push('edit: ' + e1);
  await settle(page);
  await snap(page, '16d-edit-transaksi');
  await typeInto(page, 'input[placeholder="0"]', '47000');
  await clickText(page, '.modal-backdrop button[type=submit]', /.*/);
  await snap(page, '16e-edit-tersimpan');
  await clickText(page, 'button', /Selesai & Tutup/);
  const d1 = await rowButton('Hapus Transaksi');
  if (d1 !== 'ok') problems.push('hapus: ' + d1);
  await settle(page);
  await snap(page, '16f-konfirmasi-hapus');
  await clickText(page, 'button', /Ya, Hapus/);
  await snap(page, '16g-terhapus');
  await page.keyboard.press('Escape');
  await clickText(page, 'button', /Tutup|Oke|OK|Selesai/);
  await typeInto(page, 'input[placeholder="Cari transaksi..."]', '');

  // Edit saldo aset
  await clickText(page, 'a, button', /Portofolio Aset & Pensiun/);
  await clickText(page, 'button[title="Edit Saldo"]', /.*/);
  {
    const inp = await page.$('main input[type=number]');
    if (inp) {
      const len = await inp.evaluate(e => String(e.value).length);
      await inp.focus(); await page.keyboard.press('End');
      for (let i = 0; i < len; i++) await page.keyboard.press('Backspace');
      await inp.type('4100000');
      await inp.evaluate(e => e.parentElement.querySelector('button').click());
    } else problems.push('tidak menemukan input saldo aset');
  }
  await snap(page, '16h-aset-tersimpan');
  await clickText(page, 'a, button', /Dashboard Ringkasan/);

  await clickText(page, 'button', /Supabase Online|Cloud Setup/);
  await snap(page, '17-status-db');
  await clickText(page, '.modal-backdrop button', /Tutup/);

  await page.select('header select', '2027');
  await snap(page, '18-tahun-2027');
  await page.select('header select', '2026');
  await settle(page);

  await clickText(page, 'button', /Kunci Layar|Kunci/);
  await snap(page, '19-dikunci-lagi');

  // ===== Ponsel (iPhone Pro Max) =====
  const m = await browser.newPage();
  await m.emulateTimezone('Asia/Jakarta');
  await m.setViewport({ width: 430, height: 932, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  m.on('pageerror', e => errors.push('mobile: ' + e.message));
  const mockM = await installMock(m, { loggedIn: true });
  await m.goto(ORIGIN + '/', { waitUntil: 'networkidle0' });
  await snap(m, '20-hp-dashboard');
  for (const [label, name] of [['Diagram', '21-hp-diagram'], ['Spending', '22-hp-spending'], ['Budget', '23-hp-budget'], ['Aset', '24-hp-aset']]) {
    await clickText(m, '.mobile-nav-item', new RegExp(`^\\s*${label}\\s*$`));
    await snap(m, name);
  }
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 0) problems.push(`hp: overflow horizontal ${overflow}px`);

  mockInfo = [
    `writes desktop: ${mock.writes.map(w => `${w.method} ${w.table || w.path}`).join(', ') || '-'}`,
    `writes hp: ${mockM.writes.length}`,
    `request produksi diblokir: ${mock.blocked.length + mockM.blocked.length}`,
  ];
  if (mock.blocked.length + mockM.blocked.length) problems.push('ada request ke *.supabase.co (diblokir)');
  if (errors.length) problems.push(...errors.map(e => 'pageerror: ' + e));
} catch (err) {
  problems.push('ERROR ' + (err?.stack || err));
} finally {
  if (browser) await browser.close();
  stopVite();
}

snapshots.__meta = mockInfo.join('\n');
fs.writeFileSync(path.join(outDir, 'snapshots.json'), JSON.stringify(snapshots, null, 2));
console.log(mockInfo.join('\n'));
console.log(`${Object.keys(snapshots).length - 1} layar direkam → ${outDir}`);

let failed = problems.length > 0;
problems.forEach(p => console.log('MASALAH  ' + p));

if (mode === 'compare') {
  const base = JSON.parse(fs.readFileSync(path.join(dirA, 'snapshots.json'), 'utf8'));
  const names = [...new Set([...Object.keys(base), ...Object.keys(snapshots)])].sort();
  let diffs = 0;
  for (const n of names) {
    if (base[n] === snapshots[n]) continue;
    diffs++;
    const a = (base[n] || '').split('\n'), b = (snapshots[n] || '').split('\n');
    console.log(`\nBEDA  ${n}`);
    const setB = new Set(b), setA = new Set(a);
    a.filter(l => !setB.has(l)).slice(0, 8).forEach(l => console.log(`  - ${l}`));
    b.filter(l => !setA.has(l)).slice(0, 8).forEach(l => console.log(`  + ${l}`));
  }
  console.log(`\n${names.length - diffs}/${names.length} layar identik`);
  if (diffs) failed = true;
}
process.exit(failed ? 1 : 0);
