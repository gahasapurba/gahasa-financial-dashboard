// Supabase tiruan untuk uji UI: semua request REST/Auth dilayani dari memori
// (data sintetis di fixtures.mjs). Request ke *.supabase.co diblokir total,
// jadi uji ini tidak pernah menyentuh produksi.
//
// Aplikasi dijalankan dengan VITE_SUPABASE_URL = origin yang sama
// (http://localhost:<port>/__mock_supabase) sehingga tidak ada CORS.
import { buildFixtures, FIXED_NOW, OWNER_ID, TEST_EMAIL } from './fixtures.mjs';

export const MOCK_PATH = '/__mock_supabase';
export const TEST_PASSWORD = 'password-uji-benar';

const FAR_FUTURE = Math.floor(new Date('2030-01-01T00:00:00Z').getTime() / 1000);

function fakeJwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: OWNER_ID, email: TEST_EMAIL, role: 'authenticated', exp: FAR_FUTURE })}.uji`;
}

export function fakeSession() {
  return {
    access_token: fakeJwt(),
    token_type: 'bearer',
    expires_in: FAR_FUTURE - Math.floor(new Date(FIXED_NOW).getTime() / 1000),
    expires_at: FAR_FUTURE,
    refresh_token: 'refresh-uji',
    user: { id: OWNER_ID, aud: 'authenticated', role: 'authenticated', email: TEST_EMAIL, app_metadata: {}, user_metadata: {}, created_at: '2026-10-27T12:00:00Z' },
  };
}

function parseFilters(params) {
  const filters = [];
  for (const [k, v] of params) {
    if (['select', 'order', 'offset', 'limit', 'on_conflict', 'columns'].includes(k)) continue;
    const m = /^(eq|neq|gt|gte|lt|lte)\.(.*)$/.exec(v);
    if (m) filters.push([k, m[1], decodeURIComponent(m[2])]);
  }
  return filters;
}

function matches(row, filters) {
  return filters.every(([col, op, val]) => {
    const a = row[col];
    const num = (x) => (typeof x === 'number' ? x : Number(x));
    switch (op) {
      case 'eq': return String(a) === val;
      case 'neq': return String(a) !== val;
      case 'gt': return num(a) > Number(val);
      case 'gte': return num(a) >= Number(val);
      case 'lt': return num(a) < Number(val);
      case 'lte': return num(a) <= Number(val);
      default: return false;
    }
  });
}

function applyOrder(rows, order) {
  if (!order) return rows;
  const keys = order.split(',').map(s => { const [c, dir] = s.split('.'); return [c, dir === 'desc' ? -1 : 1]; });
  return [...rows].sort((x, y) => {
    for (const [c, d] of keys) {
      const a = x[c], b = y[c];
      if (a === b) continue;
      const cmp = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
      if (cmp) return cmp * d;
    }
    return 0;
  });
}

let idCounter = 0;
function newId() {
  idCounter++;
  return `99999999-0000-4000-8000-${String(idCounter).padStart(12, '0')}`;
}

/**
 * Pasang Supabase tiruan pada halaman puppeteer.
 * @returns {{ store, writes, blocked }} store = data in-memory; writes = log request tulis.
 */
export async function installMock(page, { loggedIn = false, store = buildFixtures(), clock = true } = {}) {
  const writes = [];
  const blocked = [];
  /** Tabel yang dipaksa gagal (uji tampilan error). */
  const failTables = new Set();

  if (clock) {
    await page.evaluateOnNewDocument((fixedIso) => {
      const RealDate = Date;
      const offset = new RealDate(fixedIso).getTime() - RealDate.now();
      class MockDate extends RealDate {
        constructor(...args) { if (args.length === 0) super(RealDate.now() + offset); else super(...args); }
        static now() { return RealDate.now() + offset; }
      }
      // eslint-disable-next-line no-global-assign
      Date = MockDate;
    }, FIXED_NOW);
  }
  if (loggedIn) {
    await page.evaluateOnNewDocument((session) => {
      try { localStorage.setItem('sb-localhost-auth-token', JSON.stringify(session)); } catch { /* abaikan */ }
    }, fakeSession());
  }

  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    const url = new URL(req.url());
    if (/\.supabase\.(co|com)$/.test(url.hostname)) {
      blocked.push(req.url());
      return req.abort('blockedbyclient');
    }
    if (!url.pathname.startsWith(MOCK_PATH)) return req.continue();

    const path = url.pathname.slice(MOCK_PATH.length);
    const method = req.method();
    const json = (status, body, extraHeaders = {}) => req.respond({
      status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', ...extraHeaders },
      body: body === undefined ? '' : JSON.stringify(body),
    });
    const body = (() => { try { return req.postData() ? JSON.parse(req.postData()) : null; } catch { return null; } })();

    // ---- Auth ----
    if (path.startsWith('/auth/v1/')) {
      if (method === 'OPTIONS') return json(200, {});
      if (path === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
        if (body?.email === TEST_EMAIL && body?.password === TEST_PASSWORD) return json(200, fakeSession());
        return json(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      if (path === '/auth/v1/token') return json(200, fakeSession());
      if (path === '/auth/v1/logout') return json(204);
      if (path === '/auth/v1/user' && method === 'PUT') { writes.push({ method, path, body: { password: '***' } }); return json(200, fakeSession().user); }
      if (path === '/auth/v1/user') return json(200, fakeSession().user);
      if (path === '/auth/v1/otp') { writes.push({ method, path }); return json(200, {}); }
      if (path === '/auth/v1/verify') return json(200, fakeSession());
      return json(404, { msg: 'mock: unknown auth path ' + path });
    }

    // ---- RPC: generate_recurring_transactions (logika sama dengan versi SQL) ----
    if (path === '/rest/v1/rpc/generate_recurring_transactions') {
      if (method === 'OPTIONS') return json(200, {});
      const authz = req.headers()['authorization'] || '';
      if (!authz.includes(fakeSession().access_token.split('.')[1])) return json(401, { code: '42501', message: 'permission denied for function generate_recurring_transactions' });
      const today = body?.p_today;
      let inserted = 0;
      for (const r of store.recurring_transactions.filter(x => x.is_active && x.start_month <= today)) {
        let [y, mo] = (r.last_generated_month || r.start_month).split('-').map(Number);
        if (r.last_generated_month) { mo += 1; if (mo > 12) { mo = 1; y += 1; } }
        let last = null;
        for (;;) {
          const mStr = `${y}-${String(mo).padStart(2, '0')}-01`;
          if (mStr > today.slice(0, 7) + '-01' || (r.end_month && mStr > r.end_month)) break;
          const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
          const due = `${y}-${String(mo).padStart(2, '0')}-${String(Math.min(r.day_of_month, dim)).padStart(2, '0')}`;
          if (due > today) break;
          const period = mStr.slice(0, 7);
          if (!store.transactions.some(t => t.recurring_id === r.id && t.recurring_period === period)) {
            store.transactions.unshift({ id: newId(), date: due, description: r.description, category: r.category, amount: r.amount, account: r.account,
              is_completed: true, notes: 'Berulang otomatis', recurring_id: r.id, recurring_period: period, year: y, month: mo,
              created_at: `${due}T12:00:00+07:00`, updated_at: `${due}T12:00:00+07:00` });
            inserted++;
          }
          last = mStr;
          mo += 1; if (mo > 12) { mo = 1; y += 1; }
        }
        if (last) r.last_generated_month = last;
      }
      writes.push({ method: 'RPC', table: 'generate_recurring_transactions', body });
      return json(200, inserted);
    }

    // ---- REST ----
    const m = /^\/rest\/v1\/([a-z_]+)$/.exec(path);
    if (!m) return json(404, { message: 'mock: unknown path ' + path });
    const table = m[1];
    if (method === 'OPTIONS') return json(200, {});
    const auth = req.headers()['authorization'] || '';
    if (!auth.includes(fakeSession().access_token.split('.')[1])) {
      return json(401, { code: '42501', message: `permission denied for table ${table}` });
    }
    if (failTables.has(table)) return json(500, { code: 'XX000', message: `uji: ${table} gagal dimuat` });
    const rows = store[table];
    if (!rows) return json(404, { code: '42P01', message: `relation "public.${table}" does not exist` });

    const params = url.searchParams;
    const filters = parseFilters(params);
    const accept = req.headers()['accept'] || '';
    const prefer = req.headers()['prefer'] || '';
    const wantsObject = accept.includes('vnd.pgrst.object');
    const respondRows = (list, status = 200) => {
      if (wantsObject) {
        if (list.length !== 1) return json(406, { code: 'PGRST116', message: `JSON object requested, multiple (or no) rows returned`, details: `Results contain ${list.length} rows` });
        return json(status, list[0]);
      }
      return json(status, list);
    };

    if (method === 'GET' || method === 'HEAD') {
      let out = applyOrder(rows.filter(r => matches(r, filters)), params.get('order'));
      const offset = Number(params.get('offset') || 0);
      const limit = params.get('limit') ? Number(params.get('limit')) : undefined;
      out = out.slice(offset, limit === undefined ? undefined : offset + limit);
      return respondRows(out);
    }

    writes.push({ method, table, query: url.search, body });
    const returning = prefer.includes('return=representation');
    const stamp = new Date(FIXED_NOW).toISOString();

    if (method === 'POST') {
      const list = Array.isArray(body) ? body : [body];
      const conflict = params.get('on_conflict');
      const upsert = prefer.includes('resolution=merge-duplicates');
      const result = [];
      for (const item of list) {
        let target = null;
        if (upsert) {
          const keys = conflict ? conflict.split(',') : (table === 'settings' ? ['key'] : ['id']);
          target = rows.find(r => keys.every(k => String(r[k]) === String(item[k])));
        }
        if (target) {
          Object.assign(target, item, { updated_at: stamp });
          result.push(target);
        } else {
          const row = { id: newId(), created_at: stamp, updated_at: stamp, ...item };
          if (table === 'transactions') { row.year = Number(row.date.slice(0, 4)); row.month = Number(row.date.slice(5, 7)); }
          if (table === 'settings') delete row.id;
          if (table === 'recurring_transactions') Object.assign(row, { is_active: item.is_active ?? true, last_generated_month: null, end_month: item.end_month ?? null, notes: item.notes ?? null });
          rows.unshift(row);
          result.push(row);
        }
      }
      return returning ? respondRows(result, 201) : json(201);
    }
    if (method === 'PATCH') {
      const hit = rows.filter(r => matches(r, filters));
      hit.forEach(r => Object.assign(r, body, { updated_at: stamp }));
      return returning ? respondRows(hit) : json(204);
    }
    if (method === 'DELETE') {
      const hit = rows.filter(r => matches(r, filters));
      store[table] = rows.filter(r => !hit.includes(r));
      return returning ? respondRows(hit) : json(204);
    }
    return json(405, { message: 'mock: method not allowed' });
  });

  return { store, writes, blocked, failTables };
}
