// One launcher for every UI test, so the same script runs in several browsers:
//   BROWSER=chrome   (default) puppeteer-core + Chrome for Testing, as before
//   BROWSER=webkit   Playwright WebKit = Safari's engine; viewports narrower than 768 px open as an
//                    iPhone (iOS Safari user agent, touch, isMobile, device pixel ratio 3)
//   BROWSER=android  Playwright Chromium (Chrome for Testing); narrow viewports open as an Android phone
//                    (Chrome Android user agent, touch, isMobile, device pixel ratio 3)
// The Playwright browsers are wrapped in a small puppeteer-compatible layer (the methods our tests use),
// so test scripts stay written against the puppeteer API.
//
//   import { launchBrowser } from './browserLaunch.mjs';
//   const browser = await launchBrowser(REPO, { args: [...] });
//
// Ported from cnt-it-apd-web (owner rule 9 Dec 2026: every change tested in Chrome and Safari, web +
// mobile, all themes). playwright + puppeteer-core are devDependencies here.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const BROWSER = (process.env.BROWSER || 'chrome').toLowerCase();
import { findChrome } from './chrome.mjs';
const CHROME = findChrome();
const MOBILE_UA = {
  webkit: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36'
};
const STORAGE_PATTERNS = ['**/storage/v1/object/public/**', '**/storage/v1/render/image/public/**'];

export async function launchBrowser(repo, { args = [] } = {}) {
  const require = createRequire(repo + '/');
  console.log(`browser: ${browserLabel()}`);
  if (BROWSER === 'chrome') {
    const puppeteer = require('puppeteer-core');
    return puppeteer.launch({ executablePath: CHROME, headless: true, args });
  }
  if (BROWSER !== 'webkit' && BROWSER !== 'android') throw new Error(`BROWSER=${BROWSER}: use chrome, webkit or android`);
  let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); }
  const raw = BROWSER === 'webkit'
    ? await pw.webkit.launch({ headless: true })
    : await pw.chromium.launch({ headless: true, executablePath: CHROME, args });
  return wrapBrowser(raw);
}

/** Label for reports, e.g. "WebKit (Safari)". */
export const browserLabel = () => ({ chrome: 'Chrome', webkit: 'WebKit (Safari)', android: 'Chromium (Android)' }[BROWSER] || BROWSER);

// ---------------------------------------------------------------------------------------------------
/** puppeteer waitUntil (networkidle0/2, possibly an array) -> Playwright's. */
const waitUntil = (o = {}) => { const w = [].concat(o.waitUntil || 'load')[0]; return { networkidle0: 'networkidle', networkidle2: 'networkidle', load: 'load', domcontentloaded: 'domcontentloaded' }[w] || 'load'; };
const RAW = new WeakMap(); // wrapper -> Playwright handle
/** puppeteer's text selector "a ::-p-text(Foo)" -> Playwright "a :has-text("Foo")" (also "a::-p-text(Foo)"). */
const sel = (s) => (typeof s === 'string' ? s.replace(/\s*::-p-text\(([^)]*)\)/g, (_, t) => `:has-text(${JSON.stringify(t.replace(/^["']|["']$/g, ''))})`) : s);
const unwrap = (v) => (v && typeof v === 'object' && RAW.has(v) ? RAW.get(v) : Array.isArray(v) ? v.map(unwrap) : v);

/** Calls a puppeteer-style function (fn, ...args) in the page; args may contain element handles. */
async function callFn(target, fn, args, handle = false) {
  if (typeof fn === 'string') return handle ? target.evaluateHandle(fn) : target.evaluate(fn);
  const page = target.page ? target : target;
  const fnHandle = await (target.evaluateHandle ? target : page).evaluateHandle(`(${fn.toString()})`);
  try {
    return handle
      ? await fnHandle.evaluateHandle((f, a) => f(...a), args.map(unwrap))
      : await fnHandle.evaluate((f, a) => f(...a), args.map(unwrap));
  } finally { fnHandle.dispose().catch(() => {}); }
}

function wrapEl(h, pageFn) {
  if (!h) return null;
  const el = h.asElement ? h.asElement() : null;
  const base = el || h;
  const w = new Proxy(base, {
    get(t, k) {
      if (k === 'uploadFile') return (...files) => t.setInputFiles(files);
      if (k === 'evaluate') return (fn, ...a) => pageFn().then((p) => callOn(p, fn, [w, ...a]));
      if (k === 'evaluateHandle') return (fn, ...a) => pageFn().then((p) => callOnHandle(p, fn, [w, ...a]));
      if (k === '$') return async (s) => wrapEl(await t.$(sel(s)), pageFn);
      if (k === '$$') return async (s) => (await t.$$(sel(s))).map((x) => wrapEl(x, pageFn));
      if (k === '$eval') return async (s, fn, ...a) => { const e = await t.$(sel(s)); if (!e) throw new Error(`failed to find element matching selector "${s}"`); return callOn(await pageFn(), fn, [wrapEl(e, pageFn), ...a]); };
      if (k === 'asElement') return () => (el ? w : null);
      if (k === 'isIntersectingViewport') return () => t.isVisible();
      if (k === 'click') return (o = {}) => t.click({ timeout: 10000, ...o });
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    }
  });
  RAW.set(w, base);
  return w;
}
const callOn = (page, fn, args) => callFn(page, fn, args);
const callOnHandle = async (page, fn, args) => { const h = await callFn(page, fn, args, true); return wrapEl(h, async () => page); };

function wrapBrowser(raw) {
  const pages = [];
  const browser = {
    __pw: true,
    __guard: false,
    async newPage() { const p = makePage(raw, browser); pages.push(p); return p; },
    async createBrowserContext() { return { newPage: () => browser.newPage(), close: async () => {} }; },
    async close() { for (const p of pages) await p.close().catch(() => {}); await raw.close(); },
    on() {}, targets: () => [], version: async () => raw.version(),
    process: () => null
  };
  return browser;
}

function makePage(raw, browser) {
  const st = { tz: 'Asia/Jakarta', bypassSW: false, viewport: { width: 800, height: 600 }, init: [], listeners: [], reqHandlers: [], intercept: false, ua: null, download: null };
  let ctx = null;
  let page = null;
  let opening = null;

  async function open() {
    if (page) return page;
    if (opening) return opening;
    opening = (async () => {
      const mobile = st.viewport.width < 768;
      ctx = await raw.newContext({
        viewport: { width: st.viewport.width, height: st.viewport.height },
        deviceScaleFactor: st.viewport.deviceScaleFactor || (mobile ? 3 : 1),
        isMobile: mobile, hasTouch: mobile,
        userAgent: st.ua || (mobile ? MOBILE_UA[BROWSER] : undefined),
        acceptDownloads: true, locale: 'id-ID', timezoneId: st.tz, serviceWorkers: st.bypassSW ? 'block' : 'allow'
      });
      if (browser.__guard) {
        for (const pat of STORAGE_PATTERNS) {
          await ctx.route(pat, (route) => {
            const m = route.request().method();
            if (m !== 'GET' && m !== 'HEAD') return route.fallback();
            browser.__guardStats.served++;
            return route.fulfill({ status: 200, headers: { 'content-type': 'image/jpeg', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }, body: m === 'HEAD' ? '' : Buffer.from(PLACEHOLDER, 'base64') });
          });
        }
      }
      page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      for (const s of st.init) await page.addInitScript(s);
      for (const [e, h] of st.listeners) attach(e, h);
      if (st.intercept || st.reqHandlers.length) await installRoute();
      if (st.download) watchDownloads();
      return page;
    })();
    return opening;
  }

  let routed = false;
  async function installRoute() {
    if (routed || !page) return;
    routed = true;
    await page.route('**/*', async (route) => {
      const f = reqFacade(route.request(), route);
      for (const h of st.reqHandlers) { try { await h(f); } catch { /* handler error */ } }
      if (!f._handled) await route.fallback().catch(() => {});
    });
  }

  function reqFacade(r, route) {
    const f = {
      _handled: false,
      url: () => r.url(), method: () => r.method(), headers: () => r.headers(), postData: () => r.postData() ?? undefined,
      hasPostData: () => Boolean(r.postData()), fetchPostData: async () => r.postData() ?? undefined,
      resourceType: () => r.resourceType(), isNavigationRequest: () => r.isNavigationRequest(),
      frame: () => r.frame(), failure: () => r.failure(),
      respond: (o = {}) => act(() => route.fulfill({ status: o.status || 200, headers: { ...(o.headers || {}), ...(o.contentType ? { 'content-type': o.contentType } : {}) }, body: o.body ?? '' })),
      abort: (reason) => act(() => route.abort(reason && reason !== 'failed' ? reason : 'failed')),
      continue: (o) => act(() => route.fallback(o))
    };
    function act(fn) { if (!route || f._handled) return Promise.resolve(); f._handled = true; return fn().catch(() => {}); }
    return f;
  }

  function attach(e, h) {
    if (e === 'request') {
      if (st.intercept) { if (!st.reqHandlers.includes(h)) st.reqHandlers.push(h); installRoute(); }
      else page.on('request', (r) => h(reqFacade(r, null)));
      return;
    }
    if (e === 'response') return page.on('response', (r) => h({ url: () => r.url(), status: () => r.status(), headers: () => r.headers(), request: () => reqFacade(r.request(), null), ok: () => r.ok(), text: () => r.text(), buffer: () => r.body() }));
    if (e === 'requestfailed') return page.on('requestfailed', (r) => h({ ...reqFacade(r, null), failure: () => ({ errorText: r.failure()?.errorText || '' }) }));
    page.on(e, h); // pageerror (Error), console (type()/text()), dialog
  }

  function watchDownloads() {
    page.on('download', async (d) => {
      try { mkdirSync(st.download, { recursive: true }); await d.saveAs(join(st.download, d.suggestedFilename())); } catch { /* ignore */ }
    });
  }

  const lazy = (name) => async (...a) => (await open())[name](...a);
  const kb = (obj) => new Proxy({}, { get: (_, k) => async (...a) => { const p = await open(); return p[obj][k](...a); } });
  const facade = {
    async goto(url, o = {}) {
      const p = await open();
      const wu = waitUntil(o);
      return p.goto(url, { waitUntil: wu, timeout: o.timeout ?? 30000 });
    },
    async setViewport(v) { st.viewport = { ...v }; if (page) await page.setViewportSize({ width: v.width, height: v.height }); },
    viewport: () => st.viewport,
    async setUserAgent(ua) { st.ua = ua; },
    async evaluateOnNewDocument(fn, ...a) {
      const s = typeof fn === 'string' ? fn : `(${fn.toString()})(...${JSON.stringify(a)})`;
      st.init.push(s);
      if (page) await page.addInitScript(s);
    },
    async setRequestInterception(on) { st.intercept = on; if (on && page) await installRoute(); },
    on(e, h) { st.listeners.push([e, h]); if (e === 'request' && st.intercept) st.reqHandlers.push(h); if (page) attach(e, h); return facade; },
    off() { return facade; },
    async evaluate(fn, ...a) { return callFn(await open(), fn, a); },
    async evaluateHandle(fn, ...a) { const p = await open(); return wrapEl(await callFn(p, fn, a, true), open); },
    async $(s) { return wrapEl(await (await open()).$(sel(s)), open); },
    async $$(s) { return (await (await open()).$$(sel(s))).map((h) => wrapEl(h, open)); },
    async $eval(s, fn, ...a) { const p = await open(); const e = await p.$(sel(s)); if (!e) throw new Error(`failed to find element matching selector "${s}"`); return callFn(p, fn, [wrapEl(e, open), ...a]); },
    async $$eval(s, fn, ...a) { const p = await open(); const els = (await p.$$(sel(s))).map((h) => wrapEl(h, open)); return callFn(p, fn, [els, ...a]); },
    async click(s, o = {}) { return (await open()).click(sel(s), { timeout: 10000, ...o }); },
    async tap(s) { return (await open()).tap(sel(s)); },
    async hover(s) { return (await open()).hover(sel(s)); },
    async focus(s) { return (await open()).focus(sel(s)); },
    async type(s, t, o = {}) { return (await open()).type(sel(s), t, o); },
    async select(s, ...v) { return (await open()).selectOption(sel(s), v.flat()); },
    async waitForSelector(s, o = {}) {
      const p = await open();
      const state = o.hidden ? 'hidden' : o.visible ? 'visible' : 'attached';
      return wrapEl(await p.waitForSelector(sel(s), { state, timeout: o.timeout ?? 30000 }), open);
    },
    async waitForFunction(fn, o = {}, ...a) {
      const p = await open();
      const polling = typeof o.polling === 'number' ? o.polling : undefined;
      return p.waitForFunction(fn, a.length ? a[0] : undefined, { timeout: o.timeout ?? 30000, ...(polling ? { polling } : {}) });
    },
    async waitForNavigation(o = {}) { return (await open()).waitForLoadState(o.waitUntil?.startsWith('networkidle') ? 'networkidle' : 'load', { timeout: o.timeout ?? 30000 }); },
    async waitForTimeout(ms) { await new Promise((r) => setTimeout(r, ms)); },
    async setOfflineMode(off) { await open(); await ctx.setOffline(off); },
    async emulateMediaType(t) { return (await open()).emulateMedia({ media: t || null }); },
    async emulateMediaFeatures(list = []) {
      const o = {};
      for (const { name, value } of list) { if (name === 'prefers-color-scheme') o.colorScheme = value; if (name === 'prefers-reduced-motion') o.reducedMotion = value; }
      return (await open()).emulateMedia(o);
    },
    async screenshot(o = {}) { const p = await open(); const { encoding, ...rest } = o; const b = await p.screenshot(rest); return encoding === 'base64' ? b.toString('base64') : b; },
    async createCDPSession() {
      // Only the download behaviour is used by our tests; files are saved to downloadPath.
      return { send: async (m, o = {}) => { if (m === 'Browser.setDownloadBehavior') { const first = !st.download; st.download = o.downloadPath; if (page && first) watchDownloads(); } return {}; }, on() {}, detach: async () => {} };
    },
    url: () => (page ? page.url() : 'about:blank'),
    title: lazy('title'), content: lazy('content'), bringToFront: lazy('bringToFront'),
    async reload(o = {}) { return (await open()).reload({ waitUntil: waitUntil(o), timeout: o.timeout ?? 30000 }); },
    async goBack(o = {}) { return (await open()).goBack({ waitUntil: waitUntil(o), timeout: o.timeout ?? 30000 }); },
    async goForward(o = {}) { return (await open()).goForward({ waitUntil: waitUntil(o), timeout: o.timeout ?? 30000 }); },
    setDefaultTimeout: (ms) => { if (page) page.setDefaultTimeout(ms); }, setDefaultNavigationTimeout: () => {},
    setCacheEnabled: async () => {}, setBypassCSP: async () => {},
    async emulateTimezone(tz) { if (page && tz !== st.tz) throw new Error('emulateTimezone after the first goto is not supported'); st.tz = tz || 'Asia/Jakarta'; },
    async setBypassServiceWorker(on) { if (page && on !== st.bypassSW) throw new Error('setBypassServiceWorker after the first goto is not supported'); st.bypassSW = on; },
    async waitForNetworkIdle(o = {}) { return (await open()).waitForLoadState('networkidle', { timeout: o.timeout ?? 30000 }); },
    async addStyleTag(o) { return (await open()).addStyleTag(o); },
    keyboard: kb('keyboard'), mouse: kb('mouse'), touchscreen: { tap: async (x, y) => (await open()).touchscreen.tap(x, y) },
    isClosed: () => (page ? page.isClosed() : false),
    async close() { if (ctx) await ctx.close().catch(() => {}); },
    get __playwright() { return page; }
  };
  return facade;
}

// 16x16 grey JPEG, same as storageGuard.mjs
const PLACEHOLDER = '/9j/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAQABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAv/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKIBi//Z';
