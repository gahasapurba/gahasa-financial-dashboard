// Data sintetis deterministik untuk uji UI dengan sesi tiruan.
// BUKAN data asli: semua nominal & deskripsi dibuat-buat. Jangan ganti dengan
// data produksi (repo publik).
import { createHash } from 'node:crypto';

export const FIXED_NOW = '2026-11-20T10:00:00+07:00';
export const TEST_PIN = '123456';
export const TEST_EMAIL = 'pemilik-uji@example.invalid';
export const OWNER_ID = '00000000-0000-4000-8000-00000000000a';

const CATEGORIES = [
  ['Daily Needs (Foods, Drinks, Utilities, Supplies, Transportations, etc) (25%)', 'Needs', 25, '#ec4899', 'Utensils'],
  ['Emergency Savings (5%)', 'Savings', 5, '#ef4444', 'ShieldAlert'],
  ['Family Savings (5%)', 'Savings', 5, '#06b6d4', 'Users'],
  ['General Savings (10%)', 'Savings', 10, '#10b981', 'PiggyBank'],
  ['Housing (21%)', 'Needs', 21, '#6366f1', 'Home'],
  ['Investments (5%)', 'Savings', 5, '#84cc16', 'TrendingUp'],
  ['Marriage Savings (5%)', 'Savings', 5, '#14b8a6', 'Heart'],
  ['Shopping (8%)', 'Wants', 8, '#f59e0b', 'ShoppingBag'],
  ['Social Savings (5%)', 'Savings', 5, '#3b82f6', 'HandHeart'],
  ['Subscriptions (11%)', 'Needs', 11, '#8b5cf6', 'Tv'],
];

const EXPENSE_CATS = [CATEGORIES[0][0], CATEGORIES[4][0], CATEGORIES[7][0], CATEGORIES[9][0]];
const DESCS = ['Makan siang uji', 'Kopi uji', 'Bensin uji', 'Listrik uji', 'Pulsa uji', 'Buku uji', 'Parkir uji', 'Belanja bulanan uji'];
const ACCOUNTS = ['Bank Mandiri', 'Bank Jago', 'Tunai / Cash'];

function uuid(prefix, n) {
  const h = createHash('sha1').update(`${prefix}-${n}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function buildFixtures() {
  const categories = CATEGORIES.map(([name, type, percentage, color, icon], i) => ({
    id: uuid('cat', i), name, type, percentage: String(percentage.toFixed(2)), color, icon, created_at: '2026-10-27T12:00:00+00:00',
  }));

  // 2026-01-01 s.d. 2026-11-20 (= FIXED_NOW): ±2 transaksi per hari, nominal deterministik.
  const transactions = [];
  let n = 0;
  for (let d = new Date(Date.UTC(2026, 0, 1)); d <= new Date(Date.UTC(2026, 10, 20)); d.setUTCDate(d.getUTCDate() + 1)) {
    const per = (d.getUTCDate() % 3) + 1;
    for (let k = 0; k < per; k++) {
      n++;
      const date = d.toISOString().slice(0, 10);
      const hour = String(7 + ((n * 5) % 14)).padStart(2, '0');
      transactions.push({
        id: uuid('tx', n),
        date,
        description: `${DESCS[n % DESCS.length]} #${n}`,
        category: EXPENSE_CATS[n % EXPENSE_CATS.length],
        amount: String(((n * 7919) % 250 + 5) * 1000) + '.00',
        account: ACCOUNTS[n % 7 === 0 ? 2 : n % 2],
        is_completed: true,
        notes: null,
        recurring_id: null,
        recurring_period: null,
        year: d.getUTCFullYear(),
        month: d.getUTCMonth() + 1,
        created_at: `${date}T${hour}:15:00+07:00`,
        updated_at: `${date}T${hour}:15:00+07:00`,
      });
    }
  }
  transactions.sort((a, b) => (b.date.localeCompare(a.date)) || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const budgeting = MONTHS.map((month_name, i) => {
    const salary = i < 11 ? 10000000 : 0;
    const bonus = i === 2 ? 5000000 : i === 10 ? 250000 : 0;
    const inc = salary + bonus;
    const r = (p) => String(Math.round(inc * p)) + '.00';
    return {
      id: uuid('bud', i), year: 2026, month: i + 1, month_name,
      monthly_salary: String(salary) + '.00', bonus_allowance: String(bonus) + '.00', total_income: String(inc) + '.00',
      notes: i === 2 ? 'Bonus uji Q1' : null,
      general_savings: r(0.10), marriage_savings: r(0.05), family_savings: r(0.05), social_savings: r(0.05),
      emergency_savings: r(0.05), investments: r(0.05), housing_budget: r(0.21), subscriptions_budget: r(0.11),
      daily_needs_budget: r(0.25), shopping_budget: r(0.08),
      created_at: '2026-10-27T12:00:00+00:00', updated_at: '2026-10-27T12:00:00+00:00',
    };
  });

  const assets = [
    ['Liquid', 'Bank Jago Main Balance', 'Bank Jago', 0],
    ['Non-Liquid', 'Saldo BPJS Ketenagakerjaan (JHT)', 'BPJS Ketenagakerjaan (JHT)', 4000000],
    ['Non-Liquid', 'Saldo BPJS Ketenagakerjaan (JP)', 'BPJS Ketenagakerjaan (JP)', 1500000],
    ['Non-Liquid', 'Saldo Mandiri Dana Pensiun', 'Mandiri Dana Pensiun', 2500000],
    ['Non-Liquid', 'Saldo Mandiri Healthcare (MHC)', 'Mandiri Healthcare (MHC)', 1000000],
    ['Non-Liquid', 'Saldo Mandiri MCO', 'Mandiri MCO', 750000],
    ['Non-Liquid', 'Saldo Premi AXA Mandiri', 'AXA Mandiri', 3000000],
  ].map(([category, name, account_name, balance], i) => ({
    id: uuid('asset', i), category, name, account_name, balance: String(balance) + '.00', notes: null, last_updated: '2026-10-27T12:00:00+00:00',
  }));

  const settings = [
    { key: 'privacy_pin_hash', value: createHash('sha256').update(TEST_PIN).digest('hex'), updated_at: '2026-10-27T12:00:00+00:00' },
    {
      key: 'finance_profile',
      value: {
        past_savings_by_year: { 2024: 5000000, 2025: 12000000 },
        current_year_savings_total: 20000000,
        pocket_baseline: { general: 3000000, marriage: 1500000, family: 1500000, social: 1500000, emergency: 1500000, emas: 750000, saham: 750000 },
        net_worth_target: 100000000,
      },
      updated_at: '2026-10-27T12:00:00+00:00',
    },
  ];

  return { categories, transactions, budgeting, assets, settings, recurring_transactions: [] };
}
