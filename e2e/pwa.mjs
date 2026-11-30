// Uji PWA pada build produksi (vite preview): manifest & installability, service
// worker aktif, terbuka saat offline, dan cache TIDAK berisi request Supabase.
//   npm run build && node e2e/pwa.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { findChrome } from './chrome.mjs';

const PORT = 5198;
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };

const server = spawn(path.join('node_modules', '.bin', 'vite'), ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(ORIGIN)).ok) break; } catch { /* belum siap */ } await sleep(250); }
  browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
  const page = await browser.newPage();
  const csp = [];
  page.on('console', m => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text().slice(0, 160)); });
  await page.setViewport({ width: 430, height: 932, isMobile: true, hasTouch: true });
  await page.goto(ORIGIN + '/', { waitUntil: 'networkidle0' });

  const cdp = await page.createCDPSession();
  const manifest = await cdp.send('Page.getAppManifest');
  ok('manifest terbaca tanpa error', !!manifest.url && manifest.errors.length === 0, JSON.stringify(manifest.errors));

  const swState = await page.evaluate(async () => {
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(() => r(null), 8000))]);
    return reg ? (reg.active?.state || 'none') : 'timeout';
  });
  ok('service worker aktif', swState === 'activated' || swState === 'activating', swState);
  await page.reload({ waitUntil: 'networkidle0' });
  ok('halaman dikendalikan service worker', await page.evaluate(() => !!navigator.serviceWorker.controller));

  const inst = await cdp.send('Page.getInstallabilityErrors');
  ok('memenuhi syarat dipasang (installable)', inst.installabilityErrors.length === 0, JSON.stringify(inst.installabilityErrors.map(e => e.errorId)));

  const m = await page.evaluate(async () => (await fetch('/manifest.webmanifest')).json());
  ok('ikon 192, 512 & maskable', ['192x192', '512x512'].every(s => m.icons.some(i => i.sizes === s)) && m.icons.some(i => i.purpose === 'maskable'));
  ok('apple-touch-icon tersedia', (await page.evaluate(async () => (await fetch('/icons/apple-touch-icon.png')).status)) === 200);

  // Offline: kerangka aplikasi tetap terbuka (layar masuk).
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(1500);
  const offlineText = await page.evaluate(() => document.body.innerText);
  ok('tetap terbuka saat offline', /Masuk|Memeriksa|Gahasa/.test(offlineText), offlineText.slice(0, 60).replace(/\n/g, ' '));
  await page.setOfflineMode(false);

  const cached = await page.evaluate(async () => {
    const out = [];
    for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(r.url);
    return out;
  });
  ok('tema dipasang skrip eksternal (bukan inline)', await page.evaluate(() => !!document.querySelector('script[src="/theme-init.js"]') && !!document.documentElement.dataset.theme));
  ok('header CSP terpasang', /script-src 'self'/.test((await fetch(ORIGIN + '/')).headers.get('content-security-policy') || ''));
  ok('tanpa pelanggaran CSP (termasuk service worker & offline)', csp.length === 0, [...new Set(csp)].join(' | '));
  ok('cache tidak berisi request Supabase', cached.length > 0 && !cached.some(u => /supabase\.(co|com)/.test(u)), `${cached.length} entri`);
} catch (err) {
  fail++;
  console.error('ERROR', err);
} finally {
  if (browser) await browser.close();
  try { process.kill(-server.pid); } catch { /* sudah mati */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
