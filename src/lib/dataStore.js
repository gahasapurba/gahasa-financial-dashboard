import { supabase } from './supabaseClient';
import seedData from '../data/seedData.json';

const STORAGE_KEYS = {
  TRANSACTIONS: 'gahasa_finance_txs',
  BUDGETING: 'gahasa_finance_budgeting',
  ASSETS: 'gahasa_finance_assets',
  CATEGORIES: 'gahasa_finance_categories',
  HISTORICAL_SAVINGS: 'gahasa_finance_hist_savings',
  IS_INITIALIZED: 'gahasa_finance_initialized_v6'
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export async function testSupabaseConnection() {
  try {
    const { data, error } = await supabase.from('transactions').select('id').limit(1);
    if (error) {
      return { connected: false, error: error.message };
    }
    return { connected: true, data };
  } catch (err) {
    return { connected: false, error: err.message };
  }
}

export function initializeLocalData() {
  if (typeof window === 'undefined') return;
  const isInit = localStorage.getItem(STORAGE_KEYS.IS_INITIALIZED);
  if (!isInit) {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(seedData.transactions));
    localStorage.setItem(STORAGE_KEYS.BUDGETING, JSON.stringify(seedData.budgeting));
    localStorage.setItem(STORAGE_KEYS.ASSETS, JSON.stringify(seedData.assets));
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(seedData.categories));
    localStorage.setItem(STORAGE_KEYS.HISTORICAL_SAVINGS, JSON.stringify(seedData.historical_savings || []));
    localStorage.setItem(STORAGE_KEYS.IS_INITIALIZED, 'true');
  }
}

// 1. Transactions API
export async function getTransactions() {
  const { connected } = await testSupabaseConnection();
  if (connected) {
    // Supabase REST API membatasi maksimal 1000 rows per query default.
    // Lakukan pagination bertahap agar SEMUA transaksi (1162+) terambil lengkap.
    let allData = [];
    let from = 0;
    const step = 1000;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .range(from, from + step - 1);

      if (error || !data || data.length === 0) {
        hasMore = false;
      } else {
        allData = allData.concat(data);
        if (data.length < step) {
          hasMore = false;
        } else {
          from += step;
        }
      }
    }

    if (allData.length > 0) {
      return allData;
    }
  }
  initializeLocalData();
  const local = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
  return local ? JSON.parse(local) : seedData.transactions;
}

export async function addTransactionsBatch(txList) {
  if (!txList || txList.length === 0) return [];
  const { connected } = await testSupabaseConnection();
  let supabaseResults = [];
  if (connected) {
    // Strip generated columns if present
    const cleanList = txList.map(({ year, month, ...rest }) => rest);
    const { data, error } = await supabase.from('transactions').insert(cleanList).select();
    if (!error && data) supabaseResults = data;
  }
  const local = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
  const newTxs = supabaseResults.length > 0 
    ? supabaseResults 
    : txList.map(t => ({ ...t, id: t.id || crypto.randomUUID(), created_at: t.created_at || new Date().toISOString() }));
  
  const updatedLocal = [...newTxs, ...local];
  localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(updatedLocal));
  return newTxs;
}

export async function addTransaction(tx) {
  const { connected } = await testSupabaseConnection();
  let supabaseResult = null;
  if (connected) {
    const { year, month, ...cleanTx } = tx;
    const { data, error } = await supabase.from('transactions').insert([cleanTx]).select().single();
    if (!error) supabaseResult = data;
  }
  const local = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
  const newTx = supabaseResult || { ...tx, id: crypto.randomUUID(), created_at: tx.created_at || new Date().toISOString() };
  local.unshift(newTx);
  localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(local));
  return newTx;
}

export async function updateTransaction(txId, updatedFields) {
  const { connected } = await testSupabaseConnection();
  let supabaseResult = null;
  if (connected) {
    const { year, month, id, ...cleanFields } = updatedFields;
    const { data, error } = await supabase
      .from('transactions')
      .update(cleanFields)
      .eq('id', txId)
      .select()
      .single();
    if (!error) supabaseResult = data;
  }
  const local = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
  const updated = local.map(t => t.id === txId ? { ...t, ...(supabaseResult || updatedFields) } : t);
  localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(updated));
  return supabaseResult || { id: txId, ...updatedFields };
}

export async function deleteTransaction(txId) {
  const { connected } = await testSupabaseConnection();
  if (connected) {
    await supabase.from('transactions').delete().eq('id', txId);
  }
  const local = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
  const updated = local.filter(t => t.id !== txId);
  localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(updated));
}

// 2. Budgeting API (Mendukung Multi-Tahun: 2026, 2027, 2028, dst)
export async function getBudgeting(year = 2026) {
  const { connected } = await testSupabaseConnection();
  if (connected) {
    const { data, error } = await supabase
      .from('budgeting')
      .select('*')
      .eq('year', year)
      .order('month', { ascending: true });
    if (!error && data && data.length > 0) return data;
  }
  
  initializeLocalData();
  const local = JSON.parse(localStorage.getItem(STORAGE_KEYS.BUDGETING) || '[]');
  const forYear = local.filter(b => b.year === year);
  
  if (forYear.length > 0) {
    return forYear.sort((a, b) => a.month - b.month);
  }

  // Jika tahun baru (misal 2027) belum ada, auto-generate template 12 bulan kosong/default
  const defaultYearBudget = MONTH_NAMES.map((m, idx) => ({
    year,
    month: idx + 1,
    month_name: m,
    monthly_salary: 0,
    bonus_allowance: 0,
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
  }));

  const merged = [...local, ...defaultYearBudget];
  localStorage.setItem(STORAGE_KEYS.BUDGETING, JSON.stringify(merged));
  return defaultYearBudget;
}

export async function updateMonthlyBudget(year, month, budgetUpdate) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`Periode budget tidak valid (tahun=${year}, bulan=${month}).`);
  }
  const { connected, error: connError } = await testSupabaseConnection();
  if (!connected) {
    // Jangan pura-pura tersimpan: tanpa koneksi, data hanya ada di browser ini
    // dan akan tertimpa data Supabase saat halaman dibuka lagi.
    throw new Error(`Tidak terhubung ke database${connError ? `: ${connError}` : ''}. Data belum tersimpan.`);
  }
  // Upsert ke Supabase — error WAJIB diperiksa. Dulu error diabaikan sehingga
  // income hanya tersimpan di localStorage lalu "hilang" saat dimuat ulang.
  const upsertBudget = (fields) => supabase
    .from('budgeting')
    .upsert({
      year,
      month,
      month_name: MONTH_NAMES[month - 1],
      ...fields
    }, { onConflict: 'year,month' })
    .select()
    .single();

  let { data, error } = await upsertBudget(budgetUpdate);
  let notesSkipped = false;
  // Kolom `notes` baru ada setelah migrasi 20261128000000_budgeting_notes.sql.
  // Sebelum itu, income tetap disimpan dan hanya keterangannya yang ditunda.
  if (error && error.code === 'PGRST204' && /notes/.test(error.message || '') && 'notes' in budgetUpdate) {
    const { notes: _skipped, ...withoutNotes } = budgetUpdate;
    ({ data, error } = await upsertBudget(withoutNotes));
    notesSkipped = !error;
  }
  if (error) {
    throw new Error(`Gagal menyimpan budget ke database: ${error.message}`);
  }

  const local = JSON.parse(localStorage.getItem(STORAGE_KEYS.BUDGETING) || '[]');
  const index = local.findIndex(b => b.year === year && b.month === month);
  if (index !== -1) {
    local[index] = { ...local[index], ...budgetUpdate };
  } else {
    local.push({
      year,
      month,
      month_name: MONTH_NAMES[month - 1],
      ...budgetUpdate
    });
  }
  localStorage.setItem(STORAGE_KEYS.BUDGETING, JSON.stringify(local));
  return { row: data, notesSkipped };
}

// 3. Assets API
export async function getAssets() {
  const { connected } = await testSupabaseConnection();
  if (connected) {
    const { data, error } = await supabase.from('assets').select('*');
    if (!error && data && data.length > 0) return data;
  }
  initializeLocalData();
  const local = localStorage.getItem(STORAGE_KEYS.ASSETS);
  return local ? JSON.parse(local) : seedData.assets;
}

export async function updateAsset(name, balance, notes) {
  const { connected } = await testSupabaseConnection();
  if (connected) {
    await supabase
      .from('assets')
      .update({ balance, notes, last_updated: new Date().toISOString() })
      .eq('name', name);
  }
  const local = JSON.parse(localStorage.getItem(STORAGE_KEYS.ASSETS) || '[]');
  const index = local.findIndex(a => a.name === name);
  if (index !== -1) {
    local[index] = { ...local[index], balance, notes, last_updated: new Date().toISOString() };
    localStorage.setItem(STORAGE_KEYS.ASSETS, JSON.stringify(local));
  }
}

// 4. Categories API
export async function getCategories() {
  const { connected } = await testSupabaseConnection();
  if (connected) {
    const { data, error } = await supabase.from('categories').select('*');
    if (!error && data && data.length > 0) return data;
  }
  initializeLocalData();
  const local = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
  return local ? JSON.parse(local) : seedData.categories;
}

// Helper: Dynamic Liquid Calculation
export function calculateDynamicLiquidAccounts(budgetingList) {
  const baselinePast = {
    general: 0,
    marriage: 0,
    family: 0,
    social: 0,
    emergency: 0,
    emas: 0,
    saham: 0
  };

  let bGeneral = 0;
  let bMarriage = 0;
  let bFamily = 0;
  let bSocial = 0;
  let bEmergency = 0;
  let bInvestments = 0;

  (budgetingList || []).forEach(b => {
    bGeneral += Number(b.general_savings || 0);
    bMarriage += Number(b.marriage_savings || 0);
    bFamily += Number(b.family_savings || 0);
    bSocial += Number(b.social_savings || 0);
    bEmergency += Number(b.emergency_savings || 0);
    bInvestments += Number(b.investments || 0);
  });

  const bEmas = Math.round(bInvestments / 2);
  const bSaham = bInvestments - bEmas;

  const generalFinal = baselinePast.general + bGeneral;
  const marriageFinal = baselinePast.marriage + bMarriage;
  const familyFinal = baselinePast.family + bFamily;
  const socialFinal = baselinePast.social + bSocial;
  const emergencyFinal = baselinePast.emergency + bEmergency;
  const emasFinal = baselinePast.emas + bEmas;
  const sahamFinal = baselinePast.saham + bSaham;

  const pastSavingsTotal = 0 + 0; // 0
  const currentYearSavingsTotal = 0;
  const totalBankJagoLiquid = pastSavingsTotal + currentYearSavingsTotal; // 0

  const pocketsList = [
    { name: 'General Savings', balance: generalFinal, ratio: '10%', notes: 'Kantong Utama Tabungan', color: '#10b981' },
    { name: 'Marriage Savings', balance: marriageFinal, ratio: '5%', notes: 'Kantong Persiapan Pernikahan', color: '#14b8a6' },
    { name: 'Family Savings', balance: familyFinal, ratio: '5%', notes: 'Kantong Tabungan Keluarga', color: '#06b6d4' },
    { name: 'Social Savings', balance: socialFinal, ratio: '5%', notes: 'Kantong Tabungan Sosial', color: '#3b82f6' },
    { name: 'Emergency Savings', balance: emergencyFinal, ratio: '5%', notes: 'Kantong Dana Darurat', color: '#ef4444' },
    { name: 'Investasi Emas (Gold Bullion)', balance: emasFinal, ratio: '2.5%', notes: 'Portofolio Logam Mulia / Emas', color: '#f59e0b', isInvestment: true },
    { name: 'Investasi Saham & Reksadana', balance: sahamFinal, ratio: '2.5%', notes: 'Portofolio Saham & Reksadana Bibit/Jago', color: '#84cc16', isInvestment: true },
  ];

  return {
    totalBankJagoLiquid,
    pastSavingsTotal,
    currentYearSavingsTotal,
    pockets: pocketsList
  };
}

// Helper: Format Rupiah
export function formatIDR(amount) {
  const num = Math.round(Number(amount) || 0);
  return 'Rp' + num.toLocaleString('id-ID');
}
