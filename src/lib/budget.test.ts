import { describe, expect, it } from 'vitest';
import { budgetTotalOf, buildBudgetUpdate, savingsAllocatedOf, spentByCategory, sumAmount, totalIncomeOf, transactionsInPeriod } from './budget';
import { calculateDynamicLiquidAccounts, emptyBudgetMonth } from './dataStore';
import type { Transaction } from '../types/models';

// Rumus lama persis seperti di App.jsx / BudgetView.jsx sebelum Fase 2.
function legacyUpdate(salary: number, bonus: number, notes: string) {
  const totalIncome = Number(salary) + Number(bonus);
  return {
    monthly_salary: Number(salary), bonus_allowance: Number(bonus), notes: notes.trim(),
    general_savings: Math.round(totalIncome * 0.10), marriage_savings: Math.round(totalIncome * 0.05),
    family_savings: Math.round(totalIncome * 0.05), social_savings: Math.round(totalIncome * 0.05),
    emergency_savings: Math.round(totalIncome * 0.05), investments: Math.round(totalIncome * 0.05),
    housing_budget: Math.round(totalIncome * 0.21), subscriptions_budget: Math.round(totalIncome * 0.11),
    daily_needs_budget: Math.round(totalIncome * 0.25), shopping_budget: Math.round(totalIncome * 0.08),
  };
}
function legacyBudgetTotal(b: Record<string, unknown>) {
  const totalIncome = Number(b.monthly_salary || 0) + Number(b.bonus_allowance || 0);
  return totalIncome > 0 ? Math.round(totalIncome * 0.65)
    : Number(b.housing_budget || 0) + Number(b.subscriptions_budget || 0) + Number(b.daily_needs_budget || 0) + Number(b.shopping_budget || 0);
}

describe('alokasi budget', () => {
  it('sama dengan rumus lama untuk 20.000 kombinasi gaji/bonus', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 20000; i++) {
      const salary = Math.round(rnd() * 60_000_000);
      const bonus = i % 3 === 0 ? 0 : Math.round(rnd() * 40_000_000);
      expect(buildBudgetUpdate(salary, bonus, ' Bonus Q1 '.trim())).toEqual(legacyUpdate(salary, bonus, ' Bonus Q1 '));
      // Total budget kini = jumlah limit tersimpan (selisih pembulatan ≤ Rp3 dari 65% lama).
      const row = { ...legacyUpdate(salary, bonus, '') };
      expect(Math.abs(budgetTotalOf(row) - legacyBudgetTotal(row))).toBeLessThanOrEqual(3);
    }
  });

  it('tanpa limit tersimpan: persen belanja aturan × income', () => {
    expect(budgetTotalOf({ monthly_salary: 1_000_000 })).toBe(650_000);
  });

  it('income 0 memakai jumlah limit per kategori', () => {
    expect(budgetTotalOf({ housing_budget: 100, subscriptions_budget: 20, daily_needs_budget: 3, shopping_budget: 4 })).toBe(127);
  });

  it('total income & tabungan', () => {
    const u = buildBudgetUpdate(10_000_000, 250_000, '');
    expect(totalIncomeOf(u)).toBe(10_250_000);
    expect(savingsAllocatedOf(u)).toBe(Math.round(10_250_000 * 0.10) + 5 * Math.round(10_250_000 * 0.05) - Math.round(10_250_000 * 0.05) + Math.round(10_250_000 * 0.05));
  });
});

describe('transaksi per periode', () => {
  const tx = (date: string, amount: number, category = 'A'): Transaction => ({
    id: date + amount, date, amount, category, description: 'x', account: null, created_at: null, updated_at: null,
    is_completed: true, notes: null, year: null, month: null, recurring_id: null, recurring_period: null,
  });
  const list = [tx('2026-11-01', 100), tx('2026-11-30', 50, 'B'), tx('2026-12-01', 7), tx('2025-11-15', 9)];

  it('memfilter berdasarkan string tanggal (tanpa geser zona waktu)', () => {
    expect(transactionsInPeriod(list, 2026, 11).map(t => t.amount)).toEqual([100, 50]);
    expect(sumAmount(transactionsInPeriod(list, 2026, 11))).toBe(150);
    expect(spentByCategory(transactionsInPeriod(list, 2026, 11))).toEqual({ A: 100, B: 50 });
  });
});

describe('akun likuid', () => {
  it('menjumlahkan saldo awal profil + akumulasi budget', () => {
    const months = [1, 2].map(m => ({ ...emptyBudgetMonth(2026, m), ...buildBudgetUpdate(10_000_000, 0, '') }));
    const r = calculateDynamicLiquidAccounts(months, {
      past_savings_by_year: { 2024: 5, 2025: 7 }, current_year_savings_total: 100,
      pocket_baseline: { general: 1, emas: 10, saham: 20 }, net_worth_target: 1000,
    });
    expect(r.totalBankJagoLiquid).toBe(112);
    expect(r.pastSavingsTotal).toBe(12);
    expect(r.netWorthTarget).toBe(1000);
    expect(r.pockets[0].balance).toBe(1 + 2_000_000);
    expect(r.pockets[5].balance).toBe(10 + 500_000); // emas = separuh investasi (dibulatkan)
    expect(r.pockets[6].balance).toBe(20 + 500_000);
  });

  it('tanpa profil semua saldo awal 0', () => {
    const r = calculateDynamicLiquidAccounts([], null);
    expect(r.totalBankJagoLiquid).toBe(0);
    expect(r.pockets.every(p => p.balance === 0)).toBe(true);
  });
});
