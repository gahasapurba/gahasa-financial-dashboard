import { describe, expect, it } from 'vitest';
import {
  countActiveFilters, dateBoundsFor, filterAndSortTransactions, nextSortRules,
  type AmountRange, type SortField, type SortRule, type TransactionFilters,
} from './transactionFilters';
import type { Transaction } from '../types/models';

// ---- Salinan persis logika lama (TransactionsView.jsx sebelum Fase 2) ----
function legacyFilterSort(transactions: Transaction[], s: Required<TransactionFilters>, sortRules: SortRule[]) {
  const { selectedYear, selectedMonth, startDate, endDate, selectedCategories, selectedAccounts, amountRange, searchQuery } = s;
  const list = transactions.filter(t => {
    const d = new Date(t.date);
    if (selectedYear && selectedYear !== 'ALL' && d.getFullYear() !== Number(selectedYear)) return false;
    if (selectedMonth && selectedMonth !== 'ALL') {
      if (d.getMonth() + 1 !== Number(selectedMonth)) return false;
    }
    const txDateStr = typeof t.date === 'string' ? t.date.slice(0, 10) : '';
    if (startDate && txDateStr && txDateStr < startDate) return false;
    if (endDate && txDateStr && txDateStr > endDate) return false;
    if (selectedCategories.length > 0 && !selectedCategories.includes(t.category)) return false;
    if (selectedAccounts.length > 0 && !selectedAccounts.includes(t.account || 'Bank Jago')) return false;
    const amt = Number(t.amount || 0);
    if (amountRange === 'UNDER_50K' && amt >= 50000) return false;
    if (amountRange === '50K_200K' && (amt < 50000 || amt > 200000)) return false;
    if (amountRange === '200K_1M' && (amt < 200000 || amt > 1000000)) return false;
    if (amountRange === 'OVER_1M' && amt <= 1000000) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!(t.description || '').toLowerCase().includes(q) && !(t.category || '').toLowerCase().includes(q) && !(t.account || '').toLowerCase().includes(q)) return false;
    }
    return true;
  });
  return list.sort((a, b) => {
    for (const rule of sortRules) {
      let diff = 0;
      if (rule.field === 'date') {
        diff = new Date(a.date).getTime() - new Date(b.date).getTime();
        if (diff === 0 && (a.created_at || b.created_at)) {
          diff = (a.created_at ? new Date(a.created_at).getTime() : 0) - (b.created_at ? new Date(b.created_at).getTime() : 0);
        }
      } else if (rule.field === 'amount') diff = Number(a.amount || 0) - Number(b.amount || 0);
      else if (rule.field === 'description') diff = (a.description || '').localeCompare(b.description || '');
      else if (rule.field === 'category') diff = (a.category || '').localeCompare(b.category || '');
      else if (rule.field === 'account') diff = (a.account || 'Bank Jago').localeCompare(b.account || 'Bank Jago');
      if (diff !== 0) return rule.order === 'asc' ? diff : -diff;
    }
    return 0;
  });
}

let seed = 42;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];

const CATS = ['Housing (21%)', 'Shopping (8%)', 'Subscriptions (11%)', 'Daily Needs (Foods, Drinks, Utilities, Supplies, Transportations, etc) (25%)'];
const ACCS = ['Bank Mandiri', 'Bank Jago', 'Tunai / Cash', null];
const WORDS = ['Kopi', 'kopi susu', 'Grab', 'Token PLN', 'Netflix', 'Makan', 'Bensin', ''];

function makeTx(n: number): Transaction[] {
  return Array.from({ length: n }, (_, i) => {
    const date = `202${5 + Math.floor(rnd() * 2)}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 28)).padStart(2, '0')}`;
    return {
      id: `t${i}`, date, description: `${pick(WORDS)} ${i % 7}`, category: pick(CATS), account: pick(ACCS),
      amount: pick([1000, 49999, 50000, 120000, 200000, 200001, 999999, 1000000, 1000001, 5000000]),
      created_at: rnd() < 0.2 ? null : `${date}T${String(Math.floor(rnd() * 24)).padStart(2, '0')}:00:00+07:00`,
      updated_at: null, is_completed: true, notes: null, year: null, month: null, recurring_id: null, recurring_period: null,
    };
  });
}

describe('filter & sort Spending Tracker', () => {
  it('identik dengan logika lama untuk 3.000 kombinasi filter/sort', () => {
    const txs = makeTx(400);
    const fields: SortField[] = ['date', 'amount', 'description', 'category', 'account'];
    for (let i = 0; i < 3000; i++) {
      const f: Required<TransactionFilters> = {
        selectedYear: pick([2025, 2026, 'ALL', null] as const),
        selectedMonth: pick([1, 6, 11, 12, 'ALL', null] as const),
        startDate: pick(['', '2025-06-15', '2026-01-01']),
        endDate: pick(['', '2026-06-30', '2026-12-31']),
        selectedCategories: rnd() < 0.5 ? [] : [pick(CATS)],
        selectedAccounts: rnd() < 0.5 ? [] : [pick(['Bank Mandiri', 'Bank Jago', 'Tunai / Cash'])],
        amountRange: pick(['ALL', 'UNDER_50K', '50K_200K', '200K_1M', 'OVER_1M'] as AmountRange[]),
        searchQuery: pick(['', '  ', 'kopi', 'MANDIRI', 'housing', 'zzz']),
      };
      const rules: SortRule[] = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ field: pick(fields), order: pick(['asc', 'desc'] as const) }));
      expect(filterAndSortTransactions(txs, f, rules).map(t => t.id)).toEqual(legacyFilterSort([...txs], f, rules).map(t => t.id));
    }
  });

  it('jumlah filter aktif', () => {
    expect(countActiveFilters({})).toBe(0);
    expect(countActiveFilters({ selectedCategories: ['A'], amountRange: 'OVER_1M', startDate: '2026-01-01', searchQuery: ' x ' })).toBe(4);
    expect(countActiveFilters({ searchQuery: '   ' })).toBe(0);
  });
});

describe('aturan sort', () => {
  it('klik biasa membalik field utama, field lain menggantikan', () => {
    expect(nextSortRules([{ field: 'date', order: 'desc' }], 'date')).toEqual([{ field: 'date', order: 'asc' }]);
    expect(nextSortRules([{ field: 'date', order: 'desc' }], 'description')).toEqual([{ field: 'description', order: 'asc' }]);
    expect(nextSortRules([{ field: 'date', order: 'desc' }, { field: 'amount', order: 'desc' }], 'amount')).toEqual([{ field: 'amount', order: 'desc' }]);
  });
  it('shift+klik menambah level, desc→asc, asc→hapus (minimal tersisa tanggal)', () => {
    let r = nextSortRules([{ field: 'date', order: 'desc' }], 'amount', true);
    expect(r).toEqual([{ field: 'date', order: 'desc' }, { field: 'amount', order: 'desc' }]);
    r = nextSortRules(r, 'amount', true);
    expect(r[1]).toEqual({ field: 'amount', order: 'asc' });
    r = nextSortRules(r, 'amount', true);
    expect(r).toEqual([{ field: 'date', order: 'desc' }]);
    expect(nextSortRules([{ field: 'amount', order: 'asc' }], 'amount', true)).toEqual([{ field: 'date', order: 'desc' }]);
  });
});

describe('batas tanggal', () => {
  it('bulan terpilih, tahun, atau bebas', () => {
    expect(dateBoundsFor(2, 2028)).toEqual({ min: '2028-02-01', max: '2028-02-29', isMonthRestricted: true });
    expect(dateBoundsFor('ALL', 'ALL')).toEqual({ min: '2020-01-01', max: '2035-12-31', isMonthRestricted: false });
    expect(dateBoundsFor(null, 2027)).toEqual({ min: '2027-01-01', max: '2027-12-31', isMonthRestricted: false });
  });
});
