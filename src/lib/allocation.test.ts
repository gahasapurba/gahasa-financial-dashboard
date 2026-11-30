import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, expensePct, normalizeRules, savingsPct, validateRules } from './allocation';
import { budgetTotalOf, buildBudgetUpdate, savingsAllocatedOf } from './budget';

describe('aturan alokasi', () => {
  it('bawaan = 35% tabungan + 65% belanja, valid', () => {
    expect(savingsPct(DEFAULT_RULES)).toBe(35);
    expect(expensePct(DEFAULT_RULES)).toBe(65);
    expect(validateRules(DEFAULT_RULES)).toEqual([]);
  });
  it('total harus tepat 100%', () => {
    const r = { ...DEFAULT_RULES, savings: { ...DEFAULT_RULES.savings, general_savings: 11 } };
    expect(validateRules(r).join(' ')).toMatch(/harus 100%/);
  });
  it('nilai tersimpan rusak → kembali ke bawaan', () => {
    expect(normalizeRules({ savings: { general_savings: 90 } })).toEqual(DEFAULT_RULES);
    expect(normalizeRules(null)).toEqual(DEFAULT_RULES);
  });
  it('nilai tersimpan valid dipakai, kunci hilang diisi bawaan', () => {
    const r = normalizeRules({ savings: { general_savings: 15 }, expenses: { shopping_budget: 3 }, alertThreshold: 90 });
    expect(r.savings.general_savings).toBe(15);
    expect(r.expenses.shopping_budget).toBe(3);
    expect(r.alertThreshold).toBe(90);
    expect(r.goldShare).toBe(50);
  });
  it('buildBudgetUpdate mengikuti aturan khusus', () => {
    const rules = { ...DEFAULT_RULES, savings: { ...DEFAULT_RULES.savings, general_savings: 20 }, expenses: { ...DEFAULT_RULES.expenses, shopping_budget: 0, daily_needs_budget: 23 } };
    expect(validateRules(rules)).toEqual([]);
    const u = buildBudgetUpdate(10_000_000, 0, '', rules);
    expect(u.general_savings).toBe(2_000_000);
    expect(u.shopping_budget).toBe(0);
    expect(budgetTotalOf(u, rules)).toBe(5_500_000);
    expect(savingsAllocatedOf(u, rules)).toBe(4_500_000);
  });
});
