import React, { useState, useEffect, useMemo } from 'react';
import SummaryCards from './components/SummaryCards';
import TransactionsView from './components/TransactionsView';
import BudgetView from './components/BudgetView';
import AssetsView from './components/AssetsView';
import AnalyticsRecapView from './components/AnalyticsRecapView';
import AddTransactionModal from './components/AddTransactionModal';
import GeminiChatSyncModal from './components/GeminiChatSyncModal';
import SupabaseModal from './components/SupabaseModal';
import AuthLockModal from './components/AuthLockModal';
import PrivacyPinModal from './components/PrivacyPinModal';
import { getCurrentSession, onAuthChange, signOut, isPrivacyUnlocked, lockPrivacy } from './lib/securityService';
import { 
  getTransactions, 
  addTransaction, 
  addTransactionsBatch,
  updateTransaction,
  deleteTransaction, 
  getBudgeting, 
  updateMonthlyBudget, 
  getAssets, 
  updateAsset, 
  getCategories, 
  getFinanceProfile,
  calculateDynamicLiquidAccounts, 
  testSupabaseConnection 
} from './lib/dataStore';
import { 
  BarChart3, 
  Receipt, 
  Target, 
  Landmark, 
  LineChart as LineChartIcon,
  Plus, 
  Sparkles,
  Eye,
  EyeOff,
  Lock
} from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// Fungsi deteksi periode finansial: jika sudah tanggal 25 ke atas (siklus gajian),
// default otomatis menampilkan bulan buku berikutnya.
// Contoh: 25 Oktober 2026 -> November 2026; 25 Desember 2026 -> Januari 2027
function getDefaultFinancialPeriod() {
  const now = new Date();
  const currentDay = now.getDate();
  let currentMonth = now.getMonth(); // 0-indexed (0 = Jan, ..., 11 = Des)
  let currentYear = now.getFullYear();

  if (currentDay >= 25) {
    currentMonth += 1;
    if (currentMonth > 11) {
      currentMonth = 0;
      currentYear += 1;
    }
  }

  return {
    year: currentYear,
    monthIndex: currentMonth + 1 // 1-indexed (1..12)
  };
}

export default function App() {
  const initialPeriod = getDefaultFinancialPeriod();
  const [activeTab, setActiveTab] = useState('DASHBOARD'); // DASHBOARD, ANALYTICS, TRANSACTIONS, BUDGET, ASSETS
  const [selectedYear, setSelectedYear] = useState(initialPeriod.year);
  const [selectedMonthIndex, setSelectedMonthIndex] = useState(initialPeriod.monthIndex);
  const [transactions, setTransactions] = useState([]);
  const [budgetingList, setBudgetingList] = useState([]);
  const [assets, setAssets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [supabaseConnected, setSupabaseConnected] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState(false);
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);

  // Auth & Privacy State
  // Terkunci sampai sesi Supabase Auth terkonfirmasi. Database menolak semua
  // akses tanpa sesi pemilik (RLS), jadi data tidak dimuat sebelum login.
  const [isLocked, setIsLocked] = useState(true);
  const [financeProfile, setFinanceProfile] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [hideValues, setHideValues] = useState(() => {
    // Default disembunyikan kecuali session privacy sudah di-unlock
    return !isPrivacyUnlocked();
  });
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [pendingActionAfterPin, setPendingActionAfterPin] = useState(null);

  const executeWithPinCheck = (action) => {
    if (!hideValues) {
      action();
    } else {
      setPendingActionAfterPin(() => action);
      setIsPrivacyModalOpen(true);
    }
  };

  const handlePrivacyToggleClick = () => {
    if (hideValues) {
      // Sedang tersembunyi (hide) -> Ingin melihat (view): minta PIN
      setIsPrivacyModalOpen(true);
    } else {
      // Sedang terbuka (view) -> Langsung kunci/sembunyikan (hide) tanpa minta PIN
      lockPrivacy();
      setHideValues(true);
    }
  };

  const handleUnlockPrivacySuccess = () => {
    setHideValues(false);
    if (pendingActionAfterPin) {
      const actionToExecute = pendingActionAfterPin;
      setPendingActionAfterPin(null);
      // Jalankan aksi edit/hapus setelah PIN valid
      setTimeout(() => {
        actionToExecute();
      }, 50);
    }
  };

  const clearData = () => {
    setTransactions([]);
    setBudgetingList([]);
    setAssets([]);
    setCategories([]);
    setFinanceProfile(null);
    setSupabaseConnected(false);
  };

  const handleLockSession = async () => {
    lockPrivacy();
    setHideValues(true);
    setIsLocked(true);
    clearData();
    try { await signOut(); } catch (err) { console.error('Gagal logout:', err); }
  };

  // Sesi login: pulihkan sesi yang tersimpan, dan kunci lagi bila sesi
  // berakhir (logout, token kedaluwarsa, atau logout dari tab lain).
  useEffect(() => {
    let active = true;
    getCurrentSession().then(session => {
      if (active && session) setIsLocked(false);
    });
    const unsubscribe = onAuthChange(session => {
      if (!session) {
        setIsLocked(true);
        setHideValues(true);
        clearData();
      }
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  // Load initial data
  const loadAllData = async (targetYear = selectedYear) => {
    setLoadError('');
    try {
      const [txs, bud, asts, cats, profile] = await Promise.all([
        getTransactions(),
        getBudgeting(targetYear),
        getAssets(),
        getCategories(),
        getFinanceProfile()
      ]);
      setTransactions(txs);
      setBudgetingList(bud);
      setAssets(asts);
      setCategories(cats);
      setFinanceProfile(profile);
      setSupabaseConnected(true);
    } catch (err) {
      setSupabaseConnected(false);
      setLoadError(err?.message || 'Gagal memuat data.');
      const conn = await testSupabaseConnection();
      setSupabaseConnected(conn.connected);
    }
  };

  useEffect(() => {
    if (!isLocked) loadAllData(selectedYear);
  }, [selectedYear, isLocked]);

  // 1. Hitung Akun Tabungan Likuid Bank Jago Secara Dinamis dari Akumulasi Budget
  const liquidData = useMemo(() => {
    return calculateDynamicLiquidAccounts(budgetingList, financeProfile);
  }, [budgetingList, financeProfile]);

  // Kategori khusus pengeluaran belanja (Expenses/Spending saja, exclude Savings/Investasi)
  const expenseCategories = useMemo(() => {
    return (categories || []).filter(c => c.type !== 'Savings');
  }, [categories]);

  // 2. Filter Non-Liquid Assets (yang manual/editable)
  const nonLiquidAssets = useMemo(() => {
    return (assets || []).filter(a => a.category === 'Non-Liquid');
  }, [assets]);

  // 3. Total Net Worth Keseluruhan (Likuid Dinamis + Non-Likuid Manual)
  const totalNetWorth = useMemo(() => {
    const liquidTotal = liquidData.totalBankJagoLiquid || 0;
    const nonLiquidTotal = nonLiquidAssets.reduce((sum, a) => sum + Number(a.balance || 0), 0);
    return liquidTotal + nonLiquidTotal;
  }, [liquidData, nonLiquidAssets]);

  // Selected Month calculations
  const currentMonthName = MONTH_NAMES[selectedMonthIndex - 1];
  const currentBudget = useMemo(() => {
    // Jangan jatuh ke budgetingList[0] (Januari): menyimpan income di bulan yang
    // belum punya baris akan menimpa data Januari. Pakai baris kosong bulan terpilih.
    return budgetingList.find(b => b.month === selectedMonthIndex)
      || { year: selectedYear, month: selectedMonthIndex, month_name: MONTH_NAMES[selectedMonthIndex - 1] };
  }, [budgetingList, selectedMonthIndex, selectedYear]);

  const currentMonthTransactions = useMemo(() => {
    return transactions.filter(t => {
      const d = new Date(t.date);
      return (d.getFullYear() === selectedYear) && ((d.getMonth() + 1) === selectedMonthIndex);
    });
  }, [transactions, selectedYear, selectedMonthIndex]);

  const actualSpentTotal = useMemo(() => {
    return currentMonthTransactions.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  }, [currentMonthTransactions]);

  const actualSpentByCategory = useMemo(() => {
    const map = {};
    currentMonthTransactions.forEach(t => {
      map[t.category] = (map[t.category] || 0) + Number(t.amount || 0);
    });
    return map;
  }, [currentMonthTransactions]);

  const monthlySalary = Number(currentBudget.monthly_salary || 0);
  const bonusAllowance = Number(currentBudget.bonus_allowance || 0);
  const totalIncome = monthlySalary + bonusAllowance;

  // Rumus Google Sheet: Budgeted Expenses adalah tepat 65% dari Total Income
  const budgetTotal = totalIncome > 0 
    ? Math.round(totalIncome * 0.65) 
    : (
        Number(currentBudget.housing_budget || 0) +
        Number(currentBudget.subscriptions_budget || 0) +
        Number(currentBudget.daily_needs_budget || 0) +
        Number(currentBudget.shopping_budget || 0)
      );

  const savingsAllocated = 
    Number(currentBudget.general_savings || 0) +
    Number(currentBudget.marriage_savings || 0) +
    Number(currentBudget.family_savings || 0) +
    Number(currentBudget.social_savings || 0) +
    Number(currentBudget.emergency_savings || 0) +
    Number(currentBudget.investments || 0);

  const handleAddTransaction = async (newTx) => {
    const saved = await addTransaction(newTx);
    setTransactions(prev => [saved, ...prev]);
    return saved;
  };

  const handleOpenEdit = (tx) => {
    setEditingTx(tx);
    setIsAddModalOpen(true);
  };

  const handleUpdateTransaction = async (txId, updatedFields) => {
    const updated = await updateTransaction(txId, updatedFields);
    setTransactions(prev => prev.map(t => t.id === txId ? { ...t, ...updated } : t));
    setEditingTx(null);
    return updated;
  };

  const handleBatchAddTransactions = async (newTxList) => {
    const savedList = await addTransactionsBatch(newTxList);
    setTransactions(prev => [...savedList, ...prev]);
    return savedList;
  };

  const handleDeleteTransaction = async (txId) => {
    await deleteTransaction(txId);
    setTransactions(prev => prev.filter(t => t.id !== txId));
  };

  const handleSaveBudget = async (year, month, updateObj) => {
    // Melempar error bila database menolak; BudgetView menampilkannya ke pengguna.
    const { row: saved, notesSkipped } = await updateMonthlyBudget(year, month, updateObj);
    const row = saved || { year, month, ...updateObj };
    setBudgetingList(prev => {
      const exists = prev.some(b => b.year === year && b.month === month);
      return exists
        ? prev.map(b => (b.year === year && b.month === month) ? { ...b, ...row } : b)
        : [...prev, row].sort((a, b) => a.month - b.month);
    });
    return { notesSkipped };
  };

  const handleUpdateAsset = async (name, balance, notes) => {
    await updateAsset(name, balance, notes);
    setAssets(prev => prev.map(a => a.name === name ? { ...a, balance, notes } : a));
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Top Header Bar */}
      <header className="glass-header" style={{ position: 'sticky', top: 0, zIndex: 100 }}>
        <div className="container header-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          
          {/* Logo & Brand (Baris 1 di mobile) */}
          <div className="header-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="header-logo" style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #10b981 0%, #3b82f6 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.35)', flexShrink: 0 }}>
              <Sparkles size={20} color="#fff" />
            </div>
            <div className="header-brand-text" style={{ flex: 1 }}>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)', lineHeight: 1.2, margin: 0 }}>
                Gahasa Purba
              </h1>
              <div className="header-subtext" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Financial Management System
              </div>
            </div>

            {/* Quick Privacy Toggle & Lock Screen */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: 'auto' }}>
              <button
                onClick={handlePrivacyToggleClick}
                className="btn btn-secondary"
                style={{ 
                  padding: '0.4rem 0.55rem', 
                  fontSize: '0.75rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.3rem',
                  color: hideValues ? '#f59e0b' : '#34d399',
                  borderColor: hideValues ? 'rgba(245, 158, 11, 0.4)' : 'rgba(16, 185, 129, 0.4)',
                  background: hideValues ? 'rgba(245, 158, 11, 0.1)' : 'rgba(16, 185, 129, 0.1)'
                }}
                title={hideValues ? 'Buka Nominal (Perlu PIN)' : 'Sembunyikan Nominal (Hide Mode)'}
              >
                {hideValues ? <EyeOff size={15} /> : <Eye size={15} />}
                <span className="privacy-btn-text" style={{ fontSize: '0.72rem' }}>
                  {hideValues ? 'Privat (Hide)' : 'Terbuka (View)'}
                </span>
              </button>

              <button
                onClick={handleLockSession}
                className="btn btn-secondary"
                style={{ 
                  padding: '0.4rem 0.55rem', 
                  fontSize: '0.75rem', 
                  color: 'var(--text-muted)',
                  borderColor: 'var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem'
                }}
                title="Kunci Layar (Password / PIN)"
              >
                <Lock size={14} />
                <span className="lock-btn-text" style={{ fontSize: '0.72rem' }}>Kunci</span>
              </button>
            </div>
          </div>

          {/* Month Selector & Action Buttons */}
          <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
            
            {/* Year Dropdown */}
            <select 
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                color: '#10b981',
                padding: '0.45rem 0.6rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map(y => (
                <option key={y} value={y} style={{ background: '#0f172a', color: '#fff' }}>
                  {y}
                </option>
              ))}
            </select>

            {/* Month Dropdown */}
            <select 
              value={selectedMonthIndex}
              onChange={(e) => setSelectedMonthIndex(Number(e.target.value))}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                padding: '0.45rem 0.65rem',
                fontSize: '0.8rem',
                fontWeight: 600,
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1} style={{ background: '#0f172a' }}>
                  {m}
                </option>
              ))}
            </select>

            {/* Supabase Status Button (Teks disederhanakan di mobile via CSS) */}
            <button 
              onClick={() => setIsDbModalOpen(true)}
              className="btn btn-secondary header-supabase-btn"
              style={{ 
                padding: '0.45rem 0.65rem', 
                fontSize: '0.75rem',
                border: `1px solid ${supabaseConnected ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
              }}
            >
              <div style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: supabaseConnected ? '#10b981' : '#f59e0b', flexShrink: 0 }} />
              <span className="desktop-db-text">{supabaseConnected ? 'Supabase Online' : 'Cloud Setup'}</span>
              <span className="mobile-db-text">Sync</span>
            </button>

            {/* Gemini AI Quick Chat / Sync Button */}
            <button 
              onClick={() => setIsGeminiModalOpen(true)}
              className="btn btn-secondary"
              style={{ 
                padding: '0.45rem 0.75rem', 
                fontSize: '0.78rem', 
                flexShrink: 0,
                background: 'rgba(139, 92, 246, 0.15)',
                border: '1px solid rgba(139, 92, 246, 0.4)',
                color: '#c4b5fd',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
              title="Input Pengeluaran lewat Chat Gemini"
            >
              <Sparkles size={14} color="#a78bfa" />
              <span>AI Chat</span>
            </button>

            {/* Quick Add Button */}
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="btn btn-primary"
              style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', flexShrink: 0 }}
            >
              <Plus size={15} />
              <span>Catat</span>
            </button>
          </div>

        </div>
      </header>

      {/* Desktop Tab Bar */}
      <div className="container desktop-tab-bar" style={{ marginTop: '1.5rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.75rem', overflowX: 'auto' }}>
          <button 
            className={`btn ${activeTab === 'DASHBOARD' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('DASHBOARD')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <BarChart3 size={16} />
            Dashboard Ringkasan
          </button>
          <button 
            className={`btn ${activeTab === 'ANALYTICS' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('ANALYTICS')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <LineChartIcon size={16} />
            Rangkuman & Diagram Tahunan
          </button>
          <button 
            className={`btn ${activeTab === 'TRANSACTIONS' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('TRANSACTIONS')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <Receipt size={16} />
            Spending Tracker ({transactions.length})
          </button>
          <button 
            className={`btn ${activeTab === 'BUDGET' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('BUDGET')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <Target size={16} />
            Budgeting & Tabungan
          </button>
          <button 
            className={`btn ${activeTab === 'ASSETS' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('ASSETS')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <Landmark size={16} />
            Portofolio Aset & Pensiun
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="container" style={{ flex: 1, marginTop: '1rem' }}>
        {loadError && !isLocked && (
          <div role="alert" style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', color: '#fca5a5', fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span>{loadError}</span>
            <button className="btn btn-secondary" onClick={() => loadAllData(selectedYear)} style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Coba lagi</button>
          </div>
        )}
        
        {/* KPI Cards (Always visible on dashboard & analytics) */}
        {(activeTab === 'DASHBOARD' || activeTab === 'ANALYTICS') && (
          <SummaryCards 
            currentMonthName={currentMonthName}
            income={totalIncome}
            budgetTotal={budgetTotal}
            actualSpent={actualSpentTotal}
            savingsAllocated={savingsAllocated}
            netWorth={totalNetWorth}
            assetTarget={liquidData.netWorthTarget}
            hideValues={hideValues}
          />
        )}

        {/* 1. Dashboard Tab */}
        {activeTab === 'DASHBOARD' && (
          <div>
            <BudgetView 
              currentBudget={currentBudget}
              actualSpentByCategory={actualSpentByCategory}
              onSaveBudget={handleSaveBudget}
              monthName={`${currentMonthName} ${selectedYear}`}
              selectedYear={selectedYear}
              hideValues={hideValues}
              onRequirePin={executeWithPinCheck}
            />
            <TransactionsView 
              transactions={transactions}
              onAddClick={() => setIsAddModalOpen(true)}
              onEditTransaction={handleOpenEdit}
              onDeleteTransaction={handleDeleteTransaction}
              selectedMonth={selectedMonthIndex}
              selectedYear={selectedYear}
              categories={expenseCategories}
              hideValues={hideValues}
              onRequirePin={executeWithPinCheck}
            />
          </div>
        )}

        {/* 2. Analytics & Diagrams Tab (BARU: Rangkuman Tahunan) */}
        {activeTab === 'ANALYTICS' && (
          <AnalyticsRecapView 
            budgetingList={budgetingList}
            pastSavingsTotal={liquidData.pastSavingsTotal}
            transactions={transactions}
            selectedYear={selectedYear}
          />
        )}

        {/* 3. Spending Tracker Tab (Keseluruhan - mencakup semua tahun & rentang tanggal bebas) */}
        {activeTab === 'TRANSACTIONS' && (
          <TransactionsView 
            transactions={transactions}
            onAddClick={() => setIsAddModalOpen(true)}
            onEditTransaction={handleOpenEdit}
            onDeleteTransaction={handleDeleteTransaction}
            selectedMonth="ALL"
            selectedYear="ALL"
            categories={expenseCategories}
            hideValues={hideValues}
            onRequirePin={executeWithPinCheck}
          />
        )}

        {/* 4. Budgeting Tab */}
        {activeTab === 'BUDGET' && (
          <BudgetView 
            currentBudget={currentBudget}
            actualSpentByCategory={actualSpentByCategory}
            onSaveBudget={handleSaveBudget}
            monthName={`${currentMonthName} ${selectedYear}`}
            selectedYear={selectedYear}
            hideValues={hideValues}
            onRequirePin={executeWithPinCheck}
          />
        )}

        {/* 5. Assets Tab */}
        {activeTab === 'ASSETS' && (
          <AssetsView 
            liquidData={liquidData}
            nonLiquidAssets={nonLiquidAssets}
            onUpdateAsset={handleUpdateAsset}
            hideValues={hideValues}
            onRequirePin={executeWithPinCheck}
          />
        )}

      </main>

      {/* Mobile iOS Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav">
        <button 
          className={`mobile-nav-item ${activeTab === 'DASHBOARD' ? 'active' : ''}`}
          onClick={() => setActiveTab('DASHBOARD')}
        >
          <BarChart3 size={19} />
          <span>Dashboard</span>
        </button>
        <button 
          className={`mobile-nav-item ${activeTab === 'ANALYTICS' ? 'active' : ''}`}
          onClick={() => setActiveTab('ANALYTICS')}
        >
          <LineChartIcon size={19} />
          <span>Diagram</span>
        </button>
        <button 
          className={`mobile-nav-item ${activeTab === 'TRANSACTIONS' ? 'active' : ''}`}
          onClick={() => setActiveTab('TRANSACTIONS')}
        >
          <Receipt size={19} />
          <span>Spending</span>
        </button>
        <button 
          className={`mobile-nav-item ${activeTab === 'BUDGET' ? 'active' : ''}`}
          onClick={() => setActiveTab('BUDGET')}
        >
          <Target size={19} />
          <span>Budget</span>
        </button>
        <button 
          className={`mobile-nav-item ${activeTab === 'ASSETS' ? 'active' : ''}`}
          onClick={() => setActiveTab('ASSETS')}
        >
          <Landmark size={19} />
          <span>Aset</span>
        </button>
      </nav>

      {/* Modals */}
      <AddTransactionModal 
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingTx(null);
        }}
        onAdd={handleAddTransaction}
        onUpdate={handleUpdateTransaction}
        initialData={editingTx}
        categories={expenseCategories}
        transactions={transactions}
      />

      <GeminiChatSyncModal 
        isOpen={isGeminiModalOpen}
        onClose={() => setIsGeminiModalOpen(false)}
        onBatchAdd={handleBatchAddTransactions}
        categories={expenseCategories}
        transactions={transactions}
      />

      <SupabaseModal 
        isOpen={isDbModalOpen}
        onClose={() => setIsDbModalOpen(false)}
        isConnected={supabaseConnected}
        onCheckAgain={loadAllData}
        transactionCount={transactions.length}
      />

      {/* Lock Screen / Password Modal */}
      <AuthLockModal 
        isOpen={isLocked}
        onUnlock={() => setIsLocked(false)}
      />

      {/* Hide / View PIN Modal */}
      <PrivacyPinModal 
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        onSuccess={handleUnlockPrivacySuccess}
      />

    </div>
  );
}
