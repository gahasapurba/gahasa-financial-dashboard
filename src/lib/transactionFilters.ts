import type { Transaction } from '../types/models';
import { datePeriod } from './period';

/** Logika filter & sort Spending Tracker (dipindah dari TransactionsView, Fase 2). */

export type SortField = 'date' | 'amount' | 'description' | 'category' | 'account';
export type SortOrder = 'asc' | 'desc';
export interface SortRule { field: SortField; order: SortOrder }
export type AmountRange = 'ALL' | 'UNDER_50K' | '50K_200K' | '200K_1M' | 'OVER_1M';
export type MonthScope = number | 'ALL' | null | undefined;
export type YearScope = number | 'ALL' | null | undefined;

export interface TransactionFilters {
  selectedYear?: YearScope;
  selectedMonth?: MonthScope;
  startDate?: string;
  endDate?: string;
  selectedCategories?: string[];
  selectedAccounts?: string[];
  amountRange?: AmountRange;
  searchQuery?: string;
}

export const DEFAULT_SORT: SortRule[] = [{ field: 'date', order: 'desc' }];
const DEFAULT_ACCOUNT = 'Bank Jago';

const defaultOrder = (field: SortField): SortOrder => (field === 'amount' || field === 'date' ? 'desc' : 'asc');

/**
 * Klik header kolom.
 * - Klik biasa: field utama dibalik arahnya; field lain menjadi satu-satunya urutan.
 * - Shift+klik: tambah level sort; klik lagi desc→asc; asc→hapus level.
 */
export function nextSortRules(prev: SortRule[], field: SortField, isMulti = false): SortRule[] {
  const existingIdx = prev.findIndex(r => r.field === field);
  if (isMulti) {
    if (existingIdx >= 0) {
      if (prev[existingIdx].order === 'desc') {
        const next = [...prev];
        next[existingIdx] = { field, order: 'asc' };
        return next;
      }
      const next = prev.filter(r => r.field !== field);
      return next.length > 0 ? next : DEFAULT_SORT;
    }
    return [...prev, { field, order: defaultOrder(field) }];
  }
  if (existingIdx === 0) return [{ field, order: prev[0].order === 'asc' ? 'desc' : 'asc' }];
  return [{ field, order: defaultOrder(field) }];
}

export function removeSortRule(prev: SortRule[], field: SortField): SortRule[] {
  const next = prev.filter(r => r.field !== field);
  return next.length > 0 ? next : DEFAULT_SORT;
}

export function toggleSortOrder(prev: SortRule[], field: SortField): SortRule[] {
  return prev.map(r => (r.field === field ? { ...r, order: r.order === 'asc' ? 'desc' : 'asc' } : r));
}

function compareBy(field: SortField, a: Transaction, b: Transaction): number {
  switch (field) {
    case 'date': {
      let diff = new Date(a.date).getTime() - new Date(b.date).getTime();
      // Tanggal sama → waktu pencatatan, agar yang terbaru di atas.
      if (diff === 0 && (a.created_at || b.created_at)) {
        diff = (a.created_at ? new Date(a.created_at).getTime() : 0) - (b.created_at ? new Date(b.created_at).getTime() : 0);
      }
      return diff;
    }
    case 'amount': return Number(a.amount || 0) - Number(b.amount || 0);
    case 'description': return (a.description || '').localeCompare(b.description || '');
    case 'category': return (a.category || '').localeCompare(b.category || '');
    case 'account': return (a.account || DEFAULT_ACCOUNT).localeCompare(b.account || DEFAULT_ACCOUNT);
    default: return 0;
  }
}

export function matchesFilters(t: Transaction, f: TransactionFilters): boolean {
  const p = datePeriod(t.date);
  if (f.selectedYear && f.selectedYear !== 'ALL' && p.year !== Number(f.selectedYear)) return false;
  if (f.selectedMonth && f.selectedMonth !== 'ALL' && p.month !== Number(f.selectedMonth)) return false;

  // Rentang tanggal (perbandingan string YYYY-MM-DD)
  const day = typeof t.date === 'string' ? t.date.slice(0, 10) : '';
  if (f.startDate && day && day < f.startDate) return false;
  if (f.endDate && day && day > f.endDate) return false;

  if (f.selectedCategories?.length && !f.selectedCategories.includes(t.category)) return false;
  if (f.selectedAccounts?.length && !f.selectedAccounts.includes(t.account || DEFAULT_ACCOUNT)) return false;

  const amt = Number(t.amount || 0);
  switch (f.amountRange) {
    case 'UNDER_50K': if (amt >= 50000) return false; break;
    case '50K_200K': if (amt < 50000 || amt > 200000) return false; break;
    case '200K_1M': if (amt < 200000 || amt > 1000000) return false; break;
    case 'OVER_1M': if (amt <= 1000000) return false; break;
    default: break;
  }

  const q = (f.searchQuery || '').trim() ? (f.searchQuery || '').toLowerCase() : '';
  if (q) {
    const hit = (t.description || '').toLowerCase().includes(q)
      || (t.category || '').toLowerCase().includes(q)
      || (t.account || '').toLowerCase().includes(q);
    if (!hit) return false;
  }
  return true;
}

export function filterAndSortTransactions(transactions: Transaction[], f: TransactionFilters, sortRules: SortRule[]): Transaction[] {
  return transactions.filter(t => matchesFilters(t, f)).sort((a, b) => {
    for (const rule of sortRules) {
      const diff = compareBy(rule.field, a, b);
      if (diff !== 0) return rule.order === 'asc' ? diff : -diff;
    }
    return 0;
  });
}

export function countActiveFilters(f: TransactionFilters): number {
  return (f.selectedCategories?.length ? 1 : 0)
    + (f.selectedAccounts?.length ? 1 : 0)
    + (f.amountRange && f.amountRange !== 'ALL' ? 1 : 0)
    + (f.startDate || f.endDate ? 1 : 0)
    + ((f.searchQuery || '').trim() ? 1 : 0);
}

/** Batas pemilih tanggal: bulan terpilih, satu tahun, atau bebas (Spending Tracker). */
export function dateBoundsFor(selectedMonth: MonthScope, selectedYear: YearScope) {
  if (selectedMonth && selectedMonth !== 'ALL') {
    const year = Number(selectedYear || 2026);
    const m = Number(selectedMonth);
    const mStr = String(m).padStart(2, '0');
    const lastDay = new Date(year, m, 0).getDate();
    return { min: `${year}-${mStr}-01`, max: `${year}-${mStr}-${String(lastDay).padStart(2, '0')}`, isMonthRestricted: true };
  }
  if (selectedYear === 'ALL') return { min: '2020-01-01', max: '2035-12-31', isMonthRestricted: false };
  return { min: `${selectedYear || 2026}-01-01`, max: `${selectedYear || 2026}-12-31`, isMonthRestricted: false };
}

/** Rekening untuk filter: selalu Mandiri, Jago, Tunai + yang ada di data. */
export function availableAccountsOf(transactions: Transaction[]): string[] {
  const set = new Set(['Bank Mandiri', 'Bank Jago', 'Tunai / Cash']);
  transactions.forEach(t => { if (t.account) set.add(t.account); });
  return Array.from(set);
}

export function categoryBadgeClass(cat: string | null | undefined): string {
  if (!cat) return 'badge-blue';
  if (cat.includes('Daily Needs') || cat.includes('25%')) return 'badge-rose';
  if (cat.includes('Subscriptions') || cat.includes('11%')) return 'badge-purple';
  if (cat.includes('Shopping') || cat.includes('8%')) return 'badge-amber';
  return 'badge-blue';
}

export function shortCategoryName(cat: string | null | undefined): string {
  if (!cat) return 'Uncategorized';
  if (cat.includes('Daily Needs')) return 'Daily Needs';
  if (cat.includes('Subscriptions')) return 'Subscriptions';
  if (cat.includes('Shopping')) return 'Shopping';
  return cat.split(' ')[0];
}
