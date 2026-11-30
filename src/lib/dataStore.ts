import { supabase } from './supabaseClient';
import { DEFAULT_RULES, normalizeRules, pctLabel, validateRules, type AllocationRules } from './allocation';
import type {
  Asset, BudgetMonth, BudgetRow, BudgetUpdate, Category, FinanceProfile, LiquidAccounts, RecurringInput, RecurringRule, Transaction, TransactionInput,
} from '../types/models';

/**
 * Akses data: Supabase adalah satu-satunya sumber data.
 *
 * - Tidak ada data contoh/seed di bundle (repo & situs publik).
 * - Tidak ada cadangan localStorage: setiap error dilempar agar UI memberi tahu
 *   (dulu error diabaikan sehingga perubahan "hilang" saat dimuat ulang).
 * - Semua tabel dilindungi RLS: hanya akun pemilik yang login bisa membaca/menulis.
 */

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
] as const;

const FINANCE_PROFILE_KEY = 'finance_profile';
const ALLOCATION_KEY = 'allocation_rules';
const PAGE_SIZE = 1000;

function fail(action: string, error: { message?: string } | null): never {
  throw new Error(`Gagal ${action}: ${error?.message || 'kesalahan tidak diketahui'}`);
}

// Kolom generated (year, month) & id tidak boleh dikirim saat menulis.
function stripTx<T extends Record<string, unknown>>(tx: T): Omit<T, 'year' | 'month' | 'id'> {
  const { year: _y, month: _m, id: _id, ...rest } = tx;
  return rest;
}

export async function testSupabaseConnection(): Promise<{ connected: boolean; error?: string }> {
  const { error } = await supabase.from('settings').select('key').limit(1);
  return error ? { connected: false, error: error.message } : { connected: true };
}

// 1. Transactions ------------------------------------------------------------

export async function getTransactions(): Promise<Transaction[]> {
  // PostgREST membatasi 1000 baris per permintaan → ambil bertahap.
  let all: Transaction[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) fail('memuat transaksi', error);
    all = all.concat(data || []);
    if (!data || data.length < PAGE_SIZE) return all;
  }
}

export async function addTransactionsBatch(txList: TransactionInput[]): Promise<Transaction[]> {
  if (!txList || txList.length === 0) return [];
  const { data, error } = await supabase.from('transactions').insert(txList.map(t => stripTx(t as Record<string, unknown>) as TransactionInput)).select();
  if (error) fail('menyimpan transaksi', error);
  return data || [];
}

export async function addTransaction(tx: TransactionInput): Promise<Transaction> {
  const { data, error } = await supabase.from('transactions').insert([stripTx(tx as Record<string, unknown>) as TransactionInput]).select().single();
  if (error) fail('menyimpan transaksi', error);
  return data;
}

export async function updateTransaction(txId: string, updatedFields: Partial<TransactionInput>): Promise<Transaction> {
  const { data, error } = await supabase
    .from('transactions')
    .update(stripTx(updatedFields as Record<string, unknown>) as Partial<TransactionInput>)
    .eq('id', txId)
    .select()
    .single();
  if (error) fail('memperbarui transaksi', error);
  return data;
}

export async function deleteTransaction(txId: string): Promise<void> {
  const { data, error } = await supabase.from('transactions').delete().eq('id', txId).select('id');
  if (error) fail('menghapus transaksi', error);
  if (!data || data.length === 0) throw new Error('Gagal menghapus transaksi: data tidak ditemukan atau akses ditolak.');
}

// 2. Budgeting (multi-tahun) -------------------------------------------------

export function emptyBudgetMonth(year: number, month: number): BudgetMonth {
  return {
    year,
    month,
    month_name: MONTH_NAMES[month - 1],
    monthly_salary: 0,
    bonus_allowance: 0,
    notes: null,
    general_savings: 0,
    marriage_savings: 0,
    family_savings: 0,
    social_savings: 0,
    emergency_savings: 0,
    investments: 0,
    housing_budget: 0,
    subscriptions_budget: 0,
    daily_needs_budget: 0,
    shopping_budget: 0
  };
}

export async function getBudgeting(year: number): Promise<BudgetMonth[]> {
  const { data, error } = await supabase
    .from('budgeting')
    .select('*')
    .eq('year', year)
    .order('month', { ascending: true });
  if (error) fail('memuat budget', error);

  // Bulan yang belum punya baris ditampilkan sebagai template kosong; baris
  // baru dibuat di database saat income bulan itu disimpan (upsert).
  const byMonth = new Map((data || []).map(b => [b.month, b]));
  return MONTH_NAMES.map((_name, idx) => byMonth.get(idx + 1) || emptyBudgetMonth(year, idx + 1));
}

export async function updateMonthlyBudget(year: number, month: number, budgetUpdate: BudgetUpdate): Promise<{ row: BudgetRow; notesSkipped: boolean }> {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`Periode budget tidak valid (tahun=${year}, bulan=${month}).`);
  }
  const { id: _id, total_income: _t, created_at: _c, updated_at: _u, ...fields } = budgetUpdate as BudgetUpdate & Partial<BudgetRow>;
  const { data, error } = await supabase
    .from('budgeting')
    .upsert({ ...fields, year, month, month_name: MONTH_NAMES[month - 1] }, { onConflict: 'year,month' })
    .select()
    .single();
  if (error) fail('menyimpan budget ke database', error);
  return { row: data, notesSkipped: false };
}

// 3. Assets ------------------------------------------------------------------

export async function getAssets(): Promise<Asset[]> {
  const { data, error } = await supabase.from('assets').select('*').order('name');
  if (error) fail('memuat aset', error);
  return data || [];
}

export async function updateAsset(name: string, balance: number, notes: string | null): Promise<void> {
  if (!Number.isFinite(balance) || balance < 0) throw new Error('Saldo aset harus angka ≥ 0.');
  const { data, error } = await supabase
    .from('assets')
    .update({ balance, notes, last_updated: new Date().toISOString() })
    .eq('name', name)
    .select('name');
  if (error) fail('memperbarui aset', error);
  if (!data || data.length === 0) throw new Error(`Gagal memperbarui aset: "${name}" tidak ditemukan.`);
}

// 4. Categories --------------------------------------------------------------

export async function getCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*');
  if (error) fail('memuat kategori', error);
  return data || [];
}

// 5. Profil keuangan (angka statis yang dulu ditulis langsung di kode) -------

export async function getFinanceProfile(): Promise<FinanceProfile | null> {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', FINANCE_PROFILE_KEY)
    .maybeSingle();
  if (error) fail('memuat profil keuangan', error);
  return (data?.value as FinanceProfile | undefined) || null;
}

// 6. Aturan alokasi (bisa diatur) -------------------------------------------

export async function getAllocationRules(): Promise<AllocationRules> {
  const { data, error } = await supabase.from('settings').select('value').eq('key', ALLOCATION_KEY).maybeSingle();
  if (error) fail('memuat aturan alokasi', error);
  return data?.value ? normalizeRules(data.value) : DEFAULT_RULES;
}

export async function saveAllocationRules(rules: AllocationRules): Promise<AllocationRules> {
  const errors = validateRules(rules);
  if (errors.length) throw new Error(errors.join(' '));
  const { error } = await supabase.from('settings').upsert({ key: ALLOCATION_KEY, value: rules as unknown as Record<string, unknown>, updated_at: new Date().toISOString() } as never);
  if (error) fail('menyimpan aturan alokasi', error);
  return rules;
}

// 7. Pengeluaran berulang -------------------------------------------------------

export async function getRecurringRules(): Promise<RecurringRule[]> {
  const { data, error } = await supabase.from('recurring_transactions').select('*').order('day_of_month').order('description');
  if (error) fail('memuat pengeluaran berulang', error);
  return data || [];
}

export async function addRecurringRule(rule: RecurringInput): Promise<RecurringRule> {
  const { data, error } = await supabase.from('recurring_transactions').insert([rule]).select().single();
  if (error) fail('menyimpan pengeluaran berulang', error);
  return data;
}

export async function updateRecurringRule(id: string, fields: Partial<RecurringInput>): Promise<RecurringRule> {
  const { data, error } = await supabase.from('recurring_transactions').update(fields).eq('id', id).select().single();
  if (error) fail('memperbarui pengeluaran berulang', error);
  return data;
}

export async function deleteRecurringRule(id: string): Promise<void> {
  const { data, error } = await supabase.from('recurring_transactions').delete().eq('id', id).select('id');
  if (error) fail('menghapus pengeluaran berulang', error);
  if (!data || data.length === 0) throw new Error('Gagal menghapus: aturan tidak ditemukan.');
}

/** Catat transaksi berulang yang sudah jatuh tempo sampai `today` (YYYY-MM-DD lokal). Mengembalikan jumlah yang dibuat. */
export async function generateRecurring(today: string): Promise<number> {
  const { data, error } = await supabase.rpc('generate_recurring_transactions', { p_today: today });
  if (error) fail('mencatat transaksi berulang', error);
  return Number(data || 0);
}

// Helper: saldo kantong likuid Bank Jago = saldo awal (profil) + akumulasi budget
export function calculateDynamicLiquidAccounts(budgetingList: BudgetMonth[] | null | undefined, profile: FinanceProfile | null | undefined, rules: AllocationRules = DEFAULT_RULES): LiquidAccounts {
  const base = profile?.pocket_baseline || {};
  const n = (v: unknown) => Number(v || 0);
  const sum = (key: keyof BudgetMonth) => (budgetingList || []).reduce((acc, b) => acc + n(b[key]), 0);

  const bInvestments = sum('investments');
  const bEmas = Math.round((bInvestments * rules.goldShare) / 100);
  const bSaham = bInvestments - bEmas;

  const pastSavingsByYear = profile?.past_savings_by_year || {};
  const pastSavingsTotal = Object.values(pastSavingsByYear).reduce((acc, v) => acc + n(v), 0);
  const currentYearSavingsTotal = n(profile?.current_year_savings_total);

  const pockets = [
    { name: 'General Savings', balance: n(base.general) + sum('general_savings'), ratio: pctLabel(rules.savings.general_savings), notes: 'Kantong Utama Tabungan', color: '#10b981' },
    { name: 'Marriage Savings', balance: n(base.marriage) + sum('marriage_savings'), ratio: pctLabel(rules.savings.marriage_savings), notes: 'Kantong Persiapan Pernikahan', color: '#14b8a6' },
    { name: 'Family Savings', balance: n(base.family) + sum('family_savings'), ratio: pctLabel(rules.savings.family_savings), notes: 'Kantong Tabungan Keluarga', color: '#06b6d4' },
    { name: 'Social Savings', balance: n(base.social) + sum('social_savings'), ratio: pctLabel(rules.savings.social_savings), notes: 'Kantong Tabungan Sosial', color: '#3b82f6' },
    { name: 'Emergency Savings', balance: n(base.emergency) + sum('emergency_savings'), ratio: pctLabel(rules.savings.emergency_savings), notes: 'Kantong Dana Darurat', color: '#ef4444' },
    { name: 'Investasi Emas (Gold Bullion)', balance: n(base.emas) + bEmas, ratio: pctLabel((rules.savings.investments * rules.goldShare) / 100), notes: 'Portofolio Logam Mulia / Emas', color: '#f59e0b', isInvestment: true },
    { name: 'Investasi Saham & Reksadana', balance: n(base.saham) + bSaham, ratio: pctLabel((rules.savings.investments * (100 - rules.goldShare)) / 100), notes: 'Portofolio Saham & Reksadana Bibit/Jago', color: '#84cc16', isInvestment: true },
  ];

  return {
    totalBankJagoLiquid: pastSavingsTotal + currentYearSavingsTotal,
    pastSavingsTotal,
    pastSavingsByYear,
    currentYearSavingsTotal,
    netWorthTarget: n(profile?.net_worth_target),
    pockets
  };
}

export function formatIDR(amount: unknown): string {
  const num = Math.round(Number(amount) || 0);
  return 'Rp' + num.toLocaleString('id-ID');
}
