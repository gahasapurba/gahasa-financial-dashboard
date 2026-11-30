// Screenshot 4 matriks (Web/HP × Terang/Gelap) per halaman, dengan sesi &
// Supabase tiruan (data sintetis). Tidak menyentuh produksi.
//   node e2e/look.mjs <folder> [/ /transaksi ...]   (default: semua halaman)
//   Opsi env: HIDE=1 → mode privasi (nominal disembunyikan)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { installMock, MOCK_PATH } from './mock-supabase.mjs';
import { findChrome } from './chrome.mjs';

const [outDir, ...routesArg] = process.argv.slice(2);
if (!outDir) { console.error('Pakai: node e2e/look.mjs <folder> [rute...]'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const ROUTES = routesArg.length ? routesArg : ['/', '/diagram', '/transaksi', '/budget', '/aset'];
const PORT = 5194;
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const slug = (r) => (r === '/' ? 'ringkasan' : r.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-'));

const vite = spawn(path.join('node_modules', '.bin', 'vite'), ['--port', String(PORT), '--strictPort'], {
  detached: true, stdio: 'ignore',
  env: { ...process.env, VITE_SUPABASE_URL: ORIGIN + MOCK_PATH, VITE_SUPABASE_ANON_KEY: 'anon-uji' },
});
const problems = [];
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(ORIGIN)).ok) break; } catch { /* belum siap */ } await sleep(250); }
  browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
  const VIEWPORTS = { web: { width: 1440, height: 900, deviceScaleFactor: 1 }, hp: { width: 430, height: 932, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };

  for (const route of ROUTES) {
    const shots = {};
    for (const theme of ['light', 'dark']) {
      for (const device of ['web', 'hp']) {
        const page = await browser.newPage();
        page.on('pageerror', e => problems.push(`${route} ${theme} ${device}: ${e.message}`));
        await page.emulateTimezone('Asia/Jakarta');
        await page.setViewport(VIEWPORTS[device]);
        await page.evaluateOnNewDocument((t, hide) => {
          localStorage.setItem('gf_theme_choice', t);
          if (!hide) sessionStorage.setItem('gahasa_finance_privacy_unlocked', 'true');
        }, theme, !!process.env.HIDE);
        await installMock(page, { loggedIn: true });
        await page.goto(ORIGIN + route, { waitUntil: 'networkidle0' });
        await sleep(300);
        // Elemen fixed (nav bawah, FAB, toast) dipindah ke dasar halaman agar tidak menutupi konten di screenshot penuh.
        await page.addStyleTag({ content: '#root{position:relative}.gf-bottomnav{position:absolute!important}.gf-fab{position:absolute!important}' });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (overflow > 0) problems.push(`${route} ${theme} ${device}: overflow horizontal ${overflow}px`);
        const file = path.join(outDir, `${slug(route)}-${device}-${theme}.png`);
        await page.screenshot({ path: file, fullPage: true });
        shots[`${device}-${theme}`] = file;
        await page.close();
      }
    }
    // Gabungkan 4 matriks
    const cell = (label, f, w) => `<figure style="margin:0;width:${w}px"><figcaption>${label}</figcaption><img src="file://${path.resolve(f)}" style="width:${w}px;display:block;border-radius:10px;border:1px solid #cbd5e1"></figure>`;
    const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:28px;background:#e2e8f0;font-family:system-ui,sans-serif;width:max-content}h1{margin:0 0 16px;font-size:26px;color:#0f172a}.row{display:flex;gap:24px;align-items:flex-start}figcaption{font-weight:700;font-size:16px;color:#334155;margin-bottom:8px}</style>
      <h1>${route} — konsep B</h1><div class="row">${cell('Web · Terang', shots['web-light'], 720)}${cell('Web · Gelap', shots['web-dark'], 720)}${cell('HP · Terang', shots['hp-light'], 330)}${cell('HP · Gelap', shots['hp-dark'], 330)}</div>`;
    const tmp = path.join(outDir, `_tmp.html`);
    fs.writeFileSync(tmp, html);
    const page = await browser.newPage();
    await page.setViewport({ width: 2240, height: 900 });
    await page.goto(`file://${path.resolve(tmp)}`, { waitUntil: 'networkidle0' });
    const out = path.join(outDir, `${slug(route)}-4-matriks.png`);
    await page.screenshot({ path: out, fullPage: true });
    await page.close();
    fs.unlinkSync(tmp);
    console.log('✓', out);
  }
} catch (err) {
  problems.push('ERROR ' + (err?.stack || err));
} finally {
  if (browser) await browser.close();
  try { process.kill(-vite.pid); } catch { /* sudah mati */ }
}
problems.forEach(p => console.log('MASALAH  ' + p));
process.exit(problems.length ? 1 : 0);
