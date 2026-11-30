/**
 * Aturan alokasi income (settings.allocation_rules), bisa diatur pemilik.
 * Bawaan = aturan Google Sheet lama: tabungan 35% (10/5/5/5/5/5) dan belanja 65% (21/11/25/8).
 *
 * Bulan yang sudah tersimpan tidak ikut berubah: limit & tabungan per bulan
 * disimpan sebagai nominal di tabel budgeting saat income disimpan.
 */

export const SAVINGS_KEYS = ['general_savings', 'marriage_savings', 'family_savings', 'social_savings', 'emergency_savings', 'investments'] as const;
export const EXPENSE_KEYS = ['housing_budget', 'subscriptions_budget', 'daily_needs_budget', 'shopping_budget'] as const;
export type SavingsKey = (typeof SAVINGS_KEYS)[number];
export type ExpenseKey = (typeof EXPENSE_KEYS)[number];

export interface AllocationRules {
  /** Persen dari total income. */
  savings: Record<SavingsKey, number>;
  expenses: Record<ExpenseKey, number>;
  /** Porsi emas dari pos investasi (persen); sisanya saham & reksadana. */
  goldShare: number;
  /** Peringatan bila pemakaian budget kategori mencapai persen ini. */
  alertThreshold: number;
}

export const DEFAULT_RULES: AllocationRules = {
  savings: { general_savings: 10, marriage_savings: 5, family_savings: 5, social_savings: 5, emergency_savings: 5, investments: 5 },
  expenses: { housing_budget: 21, subscriptions_budget: 11, daily_needs_budget: 25, shopping_budget: 8 },
  goldShare: 50,
  alertThreshold: 85,
};

export const SAVINGS_LABELS: Record<SavingsKey, string> = {
  general_savings: 'General Savings',
  marriage_savings: 'Marriage Savings',
  family_savings: 'Family Savings',
  social_savings: 'Social Savings',
  emergency_savings: 'Emergency Savings',
  investments: 'Investasi',
};

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, v) => a + Number(v || 0), 0);
export const savingsPct = (r: AllocationRules) => sum(r.savings);
export const expensePct = (r: AllocationRules) => sum(r.expenses);

const clampNum = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/** Gabungkan nilai tersimpan dengan bawaan (kunci hilang/tidak valid → bawaan). */
export function normalizeRules(raw: unknown): AllocationRules {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<AllocationRules>;
  const savings = { ...DEFAULT_RULES.savings };
  const expenses = { ...DEFAULT_RULES.expenses };
  for (const k of SAVINGS_KEYS) savings[k] = clampNum(r.savings?.[k], DEFAULT_RULES.savings[k]);
  for (const k of EXPENSE_KEYS) expenses[k] = clampNum(r.expenses?.[k], DEFAULT_RULES.expenses[k]);
  const out: AllocationRules = {
    savings,
    expenses,
    goldShare: clampNum(r.goldShare, DEFAULT_RULES.goldShare),
    alertThreshold: clampNum(r.alertThreshold, DEFAULT_RULES.alertThreshold),
  };
  // Aturan tersimpan yang rusak tidak boleh merusak perhitungan.
  return validateRules(out).length ? DEFAULT_RULES : out;
}

/** Daftar pesan kesalahan; kosong = valid. */
export function validateRules(r: AllocationRules): string[] {
  const errors: string[] = [];
  const all = [...Object.values(r.savings), ...Object.values(r.expenses)];
  if (all.some(v => !Number.isFinite(v) || v < 0 || v > 100)) errors.push('Setiap persentase harus antara 0 dan 100.');
  const total = Math.round((savingsPct(r) + expensePct(r)) * 100) / 100;
  if (total !== 100) errors.push(`Total tabungan + belanja harus 100% (sekarang ${total.toLocaleString('id-ID')}%).`);
  if (!Number.isFinite(r.goldShare) || r.goldShare < 0 || r.goldShare > 100) errors.push('Porsi emas harus antara 0 dan 100%.');
  if (!Number.isFinite(r.alertThreshold) || r.alertThreshold < 50 || r.alertThreshold > 100) errors.push('Ambang peringatan harus antara 50% dan 100%.');
  return errors;
}

export const pctLabel = (v: number) => `${v.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
