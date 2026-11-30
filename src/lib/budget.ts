import type { BudgetMonth, BudgetUpdate, Transaction } from '../types/models';
import { DEFAULT_RULES, EXPENSE_KEYS, SAVINGS_KEYS, expensePct, savingsPct, type AllocationRules } from './allocation';
import { datePeriod } from './period';

/**
 * Perhitungan budget bulanan. Persentase dari aturan alokasi (lib/allocation);
 * bawaan = aturan Google Sheet lama (tabungan 35%, belanja 65%).
 */

const num = (v: unknown) => Number(v || 0);

export function totalIncomeOf(b: Partial<BudgetMonth> | null | undefined): number {
  return num(b?.monthly_salary) + num(b?.bonus_allowance);
}

/** Jumlah limit belanja yang tersimpan untuk bulan itu. */
export function storedExpenseTotal(b: Partial<BudgetMonth>): number {
  return EXPENSE_KEYS.reduce((acc, k) => acc + num(b[k]), 0);
}

/**
 * Limit pengeluaran bulan ini. Memakai limit per kategori yang tersimpan saat
 * income disimpan (jadi mengubah aturan tidak mengubah bulan lama); bila belum
 * ada, persentase belanja dari aturan × income.
 */
export function budgetTotalOf(b: Partial<BudgetMonth>, rules: AllocationRules = DEFAULT_RULES): number {
  const stored = storedExpenseTotal(b);
  if (stored > 0) return stored;
  const income = totalIncomeOf(b);
  return income > 0 ? Math.round((income * expensePct(rules)) / 100) : 0;
}

/** Tabungan & investasi bulan itu (nominal tersimpan; bila kosong, persen aturan × income). */
export function savingsAllocatedOf(b: Partial<BudgetMonth>, rules: AllocationRules = DEFAULT_RULES): number {
  const stored = SAVINGS_KEYS.reduce((acc, k) => acc + num(b[k]), 0);
  if (stored > 0) return stored;
  const income = totalIncomeOf(b);
  return income > 0 ? Math.round((income * savingsPct(rules)) / 100) : 0;
}

/** Objek yang disimpan saat income diubah: semua pos dihitung dari aturan. */
export function buildBudgetUpdate(salary: number, bonus: number, notes: string, rules: AllocationRules = DEFAULT_RULES): BudgetUpdate {
  const income = salary + bonus;
  const r = (pct: number) => Math.round((income * pct) / 100);
  const out: BudgetUpdate = { monthly_salary: salary, bonus_allowance: bonus, notes };
  for (const k of SAVINGS_KEYS) out[k] = r(rules.savings[k]);
  for (const k of EXPENSE_KEYS) out[k] = r(rules.expenses[k]);
  return out;
}

export function transactionsInPeriod(transactions: Transaction[], year: number, month: number): Transaction[] {
  return transactions.filter(t => {
    const p = datePeriod(t.date);
    return p.year === year && p.month === month;
  });
}

export function sumAmount(transactions: Transaction[]): number {
  return transactions.reduce((acc, t) => acc + num(t.amount), 0);
}

export function spentByCategory(transactions: Transaction[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const t of transactions) map[t.category] = (map[t.category] || 0) + num(t.amount);
  return map;
}
