// Screenshot dialog utama dalam 4 matriks (Web/HP × Terang/Gelap) dengan sesi &
// Supabase tiruan. Tidak menyentuh produksi.
//   node e2e/look-dialogs.mjs <folder>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { installMock, MOCK_PATH } from './mock-supabase.mjs';
import { findChrome } from './chrome.mjs';
import { composite, VIEWPORTS } from './composite.mjs';

const outDir = process.argv[2];
if (!outDir) { console.error('Pakai: node e2e/look-dialogs.mjs <folder>'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const PORT = 5195;
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function click(page, selector, re) {
  const ok = await page.evaluate((sel, src) => {
    const r = new RegExp(src, 'i');
    const el = [...document.querySelectorAll(sel)].find(e => r.test(e.textContent || '') || r.test(e.getAttribute('aria-label') || ''));
    if (el) { el.click(); return true; }
    return false;
  }, selector, re.source);
  await sleep(250);
  return ok;
}
async function openAdd(page, device) {
  if (device === 'hp') { await click(page, '.gf-fab', /.*/); await click(page, '.gf-dialog button', /Catat pengeluaran/); }
  else await click(page, 'header button', /^\s*Catat\s*$/);
}
async function openAi(page, device) {
  if (device === 'hp') { await click(page, '.gf-fab', /.*/); await click(page, '.gf-dialog button', /AI Chat/); }
  else await click(page, 'header button', /AI Chat/);
}

const SCENES = [
  { name: 'masuk', loggedIn: false, route: '/', act: async () => {} },
  { name: 'pin', loggedIn: true, hide: true, route: '/', act: async (p) => { await click(p, 'header button', /tampilkan nominal/); } },
  { name: 'catat', loggedIn: true, route: '/', act: async (p, d) => { await openAdd(p, d); await p.type('input[name="amount"]', '45000'); } },
  { name: 'ai-chat', loggedIn: true, route: '/', act: async (p, d) => { await openAi(p, d); await p.type('textarea', 'Kopi susu 28rb jago jam 09:15\nGrab ke kantor 23.500 jago\nToken listrik 200rb mandiri'); } },
  { name: 'filter', loggedIn: true, route: '/transaksi', act: async (p) => { await click(p, 'button', /^\s*Filter/); await click(p, '.gf-dialog button.gf-chip', /Shopping/); } },
  { name: 'ubah-income', loggedIn: true, route: '/', act: async (p) => { await click(p, 'button', /Ubah income/); } },
  { name: 'atur-alokasi', loggedIn: true, route: '/budget', act: async (p) => { await click(p, 'button', /Atur alokasi/); } },
  { name: 'pengeluaran-berulang', loggedIn: true, route: '/budget', act: async (p) => { await click(p, 'button', /^Tambah$/); await p.type('[role=dialog] input[placeholder^="Misal: Langganan"]', 'Langganan streaming'); } },
  { name: 'ekspor', loggedIn: true, route: '/transaksi', act: async (p) => { await click(p, 'button', /^Ekspor$/); } },
];

const vite = spawn(path.join('node_modules', '.bin', 'vite'), ['--port', String(PORT), '--strictPort'], {
  detached: true, stdio: 'ignore',
  env: { ...process.env, VITE_SUPABASE_URL: ORIGIN + MOCK_PATH, VITE_SUPABASE_ANON_KEY: 'anon-uji' },
});
const problems = [];
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(ORIGIN)).ok) break; } catch { /* belum siap */ } await sleep(250); }
  browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
  for (const sc of SCENES) {
    const shots = {};
    for (const theme of ['light', 'dark']) {
      for (const device of ['web', 'hp']) {
        const page = await browser.newPage();
        page.on('pageerror', e => problems.push(`${sc.name} ${theme} ${device}: ${e.message}`));
        await page.emulateTimezone('Asia/Jakarta');
        await page.setViewport(VIEWPORTS[device]);
        await page.evaluateOnNewDocument((t, hide) => {
          localStorage.setItem('gf_theme_choice', t);
          if (!hide) sessionStorage.setItem('gahasa_finance_privacy_unlocked', 'true');
        }, theme, !!sc.hide);
        await installMock(page, { loggedIn: sc.loggedIn });
        await page.goto(ORIGIN + sc.route, { waitUntil: 'networkidle0' });
        await sleep(250);
        await sc.act(page, device);
        await sleep(400);
        const file = path.join(outDir, `${sc.name}-${device}-${theme}.png`);
        await page.screenshot({ path: file });
        shots[`${device}-${theme}`] = file;
        await page.close();
      }
    }
    const out = path.join(outDir, `${sc.name}-4-matriks.png`);
    await composite(browser, `Dialog: ${sc.name}`, shots, out);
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
