// Audit aksesibilitas axe-core (WCAG 2.1 A/AA) untuk semua halaman & dialog utama,
// tema terang/gelap, web/HP. Sesi & Supabase tiruan. Target: 0 pelanggaran.
//   node e2e/a11y.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';
import { installMock, MOCK_PATH } from './mock-supabase.mjs';
import { findChrome } from './chrome.mjs';
import { VIEWPORTS } from './composite.mjs';

const require = createRequire(import.meta.url);
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PORT = 5197;
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function click(page, selector, re) {
  await page.evaluate((sel, src) => {
    const r = new RegExp(src, 'i');
    const el = [...document.querySelectorAll(sel)].find(e => r.test((e.textContent || '').trim()) || r.test(e.getAttribute('aria-label') || ''));
    el?.click();
  }, selector, re.source);
  await sleep(350);
}

const SCENES = [
  { name: 'masuk', loggedIn: false, route: '/' },
  { name: 'ringkasan', route: '/' },
  { name: 'diagram', route: '/diagram' },
  { name: 'transaksi', route: '/transaksi' },
  { name: 'budget', route: '/budget' },
  { name: 'aset', route: '/aset' },
  { name: 'ringkasan-tersembunyi', route: '/', hide: true },
  { name: 'dialog-pin', route: '/', hide: true, act: (p) => click(p, 'header button', /tampilkan nominal/) },
  { name: 'dialog-catat', route: '/', act: (p, d) => d === 'hp' ? click(p, '.gf-fab', /./).then(() => click(p, '[role=dialog] button', /Catat pengeluaran/)) : click(p, 'header button', /^Catat$/) },
  { name: 'dialog-ai', route: '/', act: async (p, d) => { if (d === 'hp') { await click(p, '.gf-fab', /./); await click(p, '[role=dialog] button', /AI Chat/); } else await click(p, 'header button', /AI Chat/); await p.type('[role=dialog] textarea', 'Kopi 28rb jago jam 09:15'); await sleep(300); } },
  { name: 'dialog-filter', route: '/transaksi', act: (p) => click(p, 'button', /^Filter/) },
  { name: 'dialog-income', route: '/', act: (p) => click(p, 'button', /Ubah income/) },
  { name: 'dialog-hapus', route: '/', act: (p) => click(p, 'button', /^Hapus transaksi/) },
  { name: 'dialog-lupa', loggedIn: false, route: '/', act: (p) => click(p, 'button', /Lupa password/) },
  { name: 'dialog-alokasi', route: '/budget', act: (p) => click(p, 'button', /Atur alokasi/) },
  { name: 'dialog-berulang', route: '/budget', act: (p) => click(p, 'button', /^Tambah$/) },
  { name: 'dialog-ekspor', route: '/transaksi', act: (p) => click(p, 'button', /^Ekspor$/) },
];

const vite = spawn(path.join('node_modules', '.bin', 'vite'), ['--port', String(PORT), '--strictPort'], {
  detached: true, stdio: 'ignore',
  env: { ...process.env, VITE_SUPABASE_URL: ORIGIN + MOCK_PATH, VITE_SUPABASE_ANON_KEY: 'anon-uji' },
});
let total = 0, runs = 0;
const seen = new Map();
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(ORIGIN)).ok) break; } catch { /* belum siap */ } await sleep(250); }
  browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
  for (const sc of SCENES) for (const theme of ['light', 'dark']) for (const device of ['web', 'hp']) {
    const page = await browser.newPage();
    await page.emulateTimezone('Asia/Jakarta');
    await page.setViewport(VIEWPORTS[device]);
    await page.evaluateOnNewDocument((t, hide) => {
      localStorage.setItem('gf_theme_choice', t);
      if (!hide) sessionStorage.setItem('gahasa_finance_privacy_unlocked', 'true');
    }, theme, !!sc.hide);
    await installMock(page, { loggedIn: sc.loggedIn !== false });
    await page.goto(ORIGIN + sc.route, { waitUntil: 'networkidle0' });
    await sleep(300);
    if (sc.act) await sc.act(page, device);
    await page.evaluate(AXE);
    const res = await page.evaluate(async () => {
      // eslint-disable-next-line no-undef
      const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
      return r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map(n => ({ target: n.target.join(' '), summary: (n.failureSummary || '').split('\n').slice(0, 3).join(' | ') })) , count: v.nodes.length }));
    });
    runs++;
    for (const v of res) {
      total += v.count;
      const key = `${v.id}`;
      if (!seen.has(key)) seen.set(key, { ...v, where: [] });
      seen.get(key).where.push(`${sc.name}/${theme}/${device}(${v.count})`);
    }
    await page.close();
  }
} finally {
  if (browser) await browser.close();
  try { process.kill(-vite.pid); } catch { /* sudah mati */ }
}
for (const v of seen.values()) {
  console.log(`\n✗ ${v.id} [${v.impact}] ${v.help}`);
  console.log(`  di: ${v.where.slice(0, 8).join(', ')}${v.where.length > 8 ? ' …' : ''}`);
  v.nodes.forEach(n => console.log(`  - ${n.target}\n    ${n.summary}`));
}
console.log(`\n${runs} pemeriksaan, ${total} pelanggaran`);
process.exit(total ? 1 : 0);
