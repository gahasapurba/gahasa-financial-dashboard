import type { BudgetMonth } from '../types/models';
import type { ExpenseKey } from './allocation';

/** Kategori belanja: kunci limit di tabel budgeting + nama kategori transaksi. */
export interface AlertGroup { key: ExpenseKey; match: string; label: string }

export interface BudgetAlert {
  key: ExpenseKey;
  label: string;
  spent: number;
  limit: number;
  /** Persen terpakai (dibulatkan). */
  pct: number;
  level: 'warn' | 'over';
}

/** Kategori yang pemakaiannya ≥ ambang (warn) atau melewati limit (over). Terurut paling parah dulu. */
export function budgetAlerts(groups: AlertGroup[], budget: Partial<BudgetMonth>, spentByCategory: Record<string, number>, threshold: number): BudgetAlert[] {
  const out: BudgetAlert[] = [];
  for (const g of groups) {
    const limit = Number(budget[g.key] || 0);
    const spent = spentByCategory[g.match] || 0;
    if (limit <= 0) continue;
    const pct = Math.round((spent / limit) * 100);
    if (spent > limit) out.push({ key: g.key, label: g.label, spent, limit, pct, level: 'over' });
    else if (pct >= threshold) out.push({ key: g.key, label: g.label, spent, limit, pct, level: 'warn' });
  }
  return out.sort((a, b) => b.pct - a.pct);
}

/**
 * Apakah tambahan `amount` membuat kategori melewati ambang atau limit
 * (dibanding sebelum transaksi). Dipakai untuk notifikasi saat mencatat.
 */
export function crossedAlert(before: number, amount: number, limit: number, threshold: number): 'warn' | 'over' | null {
  if (limit <= 0 || amount <= 0) return null;
  const after = before + amount;
  if (after > limit && before <= limit) return 'over';
  if ((after / limit) * 100 >= threshold && (before / limit) * 100 < threshold) return 'warn';
  return null;
}
