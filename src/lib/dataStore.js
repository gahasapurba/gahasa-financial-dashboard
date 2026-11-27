import { supabase } from './supabaseClient';

/**
 * Akses data (Fase 1): Supabase adalah satu-satunya sumber data.
 *
 * - Tidak ada data contoh/seed di bundle (repo & situs publik).
 * - Tidak ada cadangan localStorage. Dulu setiap error database diabaikan lalu
 *   data hanya disimpan di browser, sehingga perubahan "hilang" saat halaman
 *   dimuat ulang. Sekarang setiap error dilempar agar UI bisa memberi tahu.
 * - Semua tabel dilindungi RLS: hanya akun pemilik yang login yang bisa
 *   membaca/menulis.
 */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const FINANCE_PROFILE_KEY = 'finance_profile';
const PAGE_SIZE = 1000;

function fail(action, error) {
  throw new Error(`Gagal ${action}: ${error?.message || 'kesalahan tidak diketahui'}`);
}

// Kolom generated (year, month, total_income) & id tidak boleh dikirim saat menulis.
function stripTx({ year: _y, month: _m, id: _id, ...rest }) {
  return rest;
}

export async function testSupabaseConnection() {
  const { error } = await supabase.from('settings').select('key').limit(1);
  return error ? { connected: false, error: error.message } : { connected: true };
}

// 1. Transactions ------------------------------------------------------------

export async function getTransactions() {
  // PostgREST membatasi 1000 baris per permintaan → ambil bertahap.
  let all = [];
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

export async function addTransactionsBatch(txList) {
  if (!txList || txList.length === 0) return [];
  const { data, error } = await supabase.from('transactions').insert(txList.map(stripTx)).select();
  if (error) fail('menyimpan transaksi', error);
  return data;
}

export async function addTransaction(tx) {
  const { data, error } = await supabase.from('transactions').insert([stripTx(tx)]).select().single();
  if (error) fail('menyimpan transaksi', error);
  return data;
}

export async function updateTransaction(txId, updatedFields) {
  const { data, error } = await supabase
    .from('transactions')
    .update(stripTx(updatedFields))
    .eq('id', txId)
    .select()
    .single();
  if (error) fail('memperbarui transaksi', error);
  return data;
}

export async function deleteTransaction(txId) {
  const { data, error } = await supabase.from('transactions').delete().eq('id', txId).select('id');
  if (error) fail('menghapus transaksi', error);
  if (!data || data.length === 0) throw new Error('Gagal menghapus transaksi: data tidak ditemukan atau akses ditolak.');
}

// 2. Budgeting (multi-tahun) -------------------------------------------------

export async function getBudgeting(year) {
  const { data, error } = await supabase
    .from('budgeting')
    .select('*')
    .eq('year', year)
    .order('month', { ascending: true });
  if (error) fail('memuat budget', error);

  // Bulan yang belum punya baris ditampilkan sebagai template kosong; baris
  // baru dibuat di database saat income bulan itu disimpan (upsert).
  const byMonth = new Map((data || []).map(b => [b.month, b]));
  return MONTH_NAMES.map((name, idx) => byMonth.get(idx + 1) || {
    year,
    month: idx + 1,
    month_name: name,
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
  });
}

export async function updateMonthlyBudget(year, month, budgetUpdate) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`Periode budget tidak valid (tahun=${year}, bulan=${month}).`);
  }
  const { id: _id, total_income: _t, created_at: _c, updated_at: _u, ...fields } = budgetUpdate;
  const { data, error } = await supabase
    .from('budgeting')
    .upsert({ ...fields, year, month, month_name: MONTH_NAMES[month - 1] }, { onConflict: 'year,month' })
    .select()
    .single();
  if (error) fail('menyimpan budget ke database', error);
  return { row: data, notesSkipped: false };
}

// 3. Assets ------------------------------------------------------------------

export async function getAssets() {
  const { data, error } = await supabase.from('assets').select('*').order('name');
  if (error) fail('memuat aset', error);
  return data || [];
}

export async function updateAsset(name, balance, notes) {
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

export async function getCategories() {
  const { data, error } = await supabase.from('categories').select('*');
  if (error) fail('memuat kategori', error);
  return data || [];
}

// 5. Profil keuangan (angka statis yang dulu ditulis langsung di kode) -------

/**
 * Bentuk nilai settings.finance_profile:
 * {
 *   past_savings_by_year: { "2024": number, "2025": number },
 *   current_year_savings_total: number,
 *   pocket_baseline: { general, marriage, family, social, emergency, emas, saham },
 *   net_worth_target: number
 * }
 */
export async function getFinanceProfile() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', FINANCE_PROFILE_KEY)
    .maybeSingle();
  if (error) fail('memuat profil keuangan', error);
  return data?.value || null;
}

// Helper: saldo kantong likuid Bank Jago = saldo awal (profil) + akumulasi budget
export function calculateDynamicLiquidAccounts(budgetingList, profile) {
  const base = profile?.pocket_baseline || {};
  const n = (v) => Number(v || 0);
  const sum = (key) => (budgetingList || []).reduce((acc, b) => acc + n(b[key]), 0);

  const bInvestments = sum('investments');
  const bEmas = Math.round(bInvestments / 2);
  const bSaham = bInvestments - bEmas;

  const pastSavingsByYear = profile?.past_savings_by_year || {};
  const pastSavingsTotal = Object.values(pastSavingsByYear).reduce((acc, v) => acc + n(v), 0);
  const currentYearSavingsTotal = n(profile?.current_year_savings_total);

  const pockets = [
    { name: 'General Savings', balance: n(base.general) + sum('general_savings'), ratio: '10%', notes: 'Kantong Utama Tabungan', color: '#10b981' },
    { name: 'Marriage Savings', balance: n(base.marriage) + sum('marriage_savings'), ratio: '5%', notes: 'Kantong Persiapan Pernikahan', color: '#14b8a6' },
    { name: 'Family Savings', balance: n(base.family) + sum('family_savings'), ratio: '5%', notes: 'Kantong Tabungan Keluarga', color: '#06b6d4' },
    { name: 'Social Savings', balance: n(base.social) + sum('social_savings'), ratio: '5%', notes: 'Kantong Tabungan Sosial', color: '#3b82f6' },
    { name: 'Emergency Savings', balance: n(base.emergency) + sum('emergency_savings'), ratio: '5%', notes: 'Kantong Dana Darurat', color: '#ef4444' },
    { name: 'Investasi Emas (Gold Bullion)', balance: n(base.emas) + bEmas, ratio: '2.5%', notes: 'Portofolio Logam Mulia / Emas', color: '#f59e0b', isInvestment: true },
    { name: 'Investasi Saham & Reksadana', balance: n(base.saham) + bSaham, ratio: '2.5%', notes: 'Portofolio Saham & Reksadana Bibit/Jago', color: '#84cc16', isInvestment: true },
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

export function formatIDR(amount) {
  const num = Math.round(Number(amount) || 0);
  return 'Rp' + num.toLocaleString('id-ID');
}
