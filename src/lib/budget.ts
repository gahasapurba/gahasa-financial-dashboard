import type { BudgetMonth, BudgetUpdate, Transaction } from '../types/models';
import { datePeriod } from './period';

/**
 * Aturan alokasi 50/30/20 versi Google Sheet pemilik:
 *   Tabungan & investasi 35% (General 10, Marriage 5, Family 5, Social 5, Emergency 5, Investasi 5)
 *   Pengeluaran 65% (Housing 21, Subscriptions 11, Daily Needs 25, Shopping 8)
 */
export const SAVINGS_ALLOCATION = {
  general_savings: 0.10,
  marriage_savings: 0.05,
  family_savings: 0.05,
  social_savings: 0.05,
  emergency_savings: 0.05,
  investments: 0.05,
} as const;

export const EXPENSE_ALLOCATION = {
  housing_budget: 0.21,
  subscriptions_budget: 0.11,
  daily_needs_budget: 0.25,
  shopping_budget: 0.08,
} as const;

export const SAVINGS_RATIO = 0.35;
export const EXPENSE_RATIO = 0.65;

const num = (v: unknown) => Number(v || 0);

export function totalIncomeOf(b: Partial<BudgetMonth> | null | undefined): number {
  return num(b?.monthly_salary) + num(b?.bonus_allowance);
}

/** Limit pengeluaran bulan ini: 65% income; bila income 0, jumlah limit per kategori. */
export function budgetTotalOf(b: Partial<BudgetMonth>): number {
  const income = totalIncomeOf(b);
  if (income > 0) return Math.round(income * EXPENSE_RATIO);
  return num(b.housing_budget) + num(b.subscriptions_budget) + num(b.daily_needs_budget) + num(b.shopping_budget);
}

export function savingsAllocatedOf(b: Partial<BudgetMonth>): number {
  return (Object.keys(SAVINGS_ALLOCATION) as (keyof typeof SAVINGS_ALLOCATION)[]).reduce((acc, k) => acc + num(b[k]), 0);
}

/** Objek yang disimpan saat "Simpan & Recalculate" di form Ubah Income. */
export function buildBudgetUpdate(salary: number, bonus: number, notes: string): BudgetUpdate {
  const income = salary + bonus;
  const r = (p: number) => Math.round(income * p);
  return {
    monthly_salary: salary,
    bonus_allowance: bonus,
    notes,
    general_savings: r(SAVINGS_ALLOCATION.general_savings),
    marriage_savings: r(SAVINGS_ALLOCATION.marriage_savings),
    family_savings: r(SAVINGS_ALLOCATION.family_savings),
    social_savings: r(SAVINGS_ALLOCATION.social_savings),
    emergency_savings: r(SAVINGS_ALLOCATION.emergency_savings),
    investments: r(SAVINGS_ALLOCATION.investments),
    housing_budget: r(EXPENSE_ALLOCATION.housing_budget),
    subscriptions_budget: r(EXPENSE_ALLOCATION.subscriptions_budget),
    daily_needs_budget: r(EXPENSE_ALLOCATION.daily_needs_budget),
    shopping_budget: r(EXPENSE_ALLOCATION.shopping_budget),
  };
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
