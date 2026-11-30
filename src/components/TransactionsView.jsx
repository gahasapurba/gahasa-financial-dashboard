import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Search, 
  Plus, 
  Trash2, 
  Edit2,
  Calendar, 
  CreditCard, 
  Tag, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown,
  Filter,
  X,
  Check,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';
import { formatIDR } from '../lib/dataStore';
import { useToast } from '../app/ToastContext';

export default function TransactionsView({ 
  transactions, 
  onAddClick, 
  onEditTransaction,
  onDeleteTransaction,
  selectedMonth,
  selectedYear,
  categories,
  hideValues = false,
  onRequirePin
}) {
  const notify = useToast();
  const displayVal = (amount) => (hideValues ? '••••••••' : formatIDR(amount));
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState([]); // Empty = All
  const [selectedAccounts, setSelectedAccounts] = useState([]); // Empty = All
  const [amountRange, setAmountRange] = useState('ALL'); // 'ALL' | 'UNDER_50K' | '50K_200K' | '200K_1M' | 'OVER_1M'
  const [startDate, setStartDate] = useState(''); // 'YYYY-MM-DD'
  const [endDate, setEndDate] = useState(''); // 'YYYY-MM-DD'

  // Multi-Sorting Rules: Array of { field: string, order: 'asc' | 'desc' }
  // Urutan array menentukan prioritas (Index 0 = Prioritas 1, Index 1 = Prioritas 2, dst)
  const [sortRules, setSortRules] = useState([
    { field: 'date', order: 'desc' }
  ]);

  const [currentPage, setCurrentPage] = useState(1);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const itemsPerPage = 20;

  // State untuk Modal Konfirmasi Hapus Transaksi & Modal Sukses Dihapus
  const [txToDelete, setTxToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletedSuccessTx, setDeletedSuccessTx] = useState(null);

  const handleEditClick = (tx) => {
    if (hideValues && onRequirePin) {
      onRequirePin(() => onEditTransaction && onEditTransaction(tx));
    } else if (onEditTransaction) {
      onEditTransaction(tx);
    }
  };

  const handleDeleteClick = (tx) => {
    if (hideValues && onRequirePin) {
      onRequirePin(() => setTxToDelete(tx));
    } else {
      setTxToDelete(tx);
    }
  };

  const confirmDelete = async () => {
    if (!txToDelete) return;
    const target = { ...txToDelete };
    setIsDeleting(true);
    try {
      await onDeleteTransaction(target.id);
      setTxToDelete(null);
      setDeletedSuccessTx(target);
    } catch (err) {
      console.error('Gagal menghapus transaksi:', err);
      notify(err?.message || 'Gagal menghapus transaksi.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Batas tanggal jika selectedMonth bukan 'ALL' (misal saat dibuka di Dashboard Ringkasan)
  const dateBounds = useMemo(() => {
    if (selectedMonth && selectedMonth !== 'ALL') {
      const year = Number(selectedYear || 2026);
      const m = Number(selectedMonth); // 1 - 12
      const mStr = String(m).padStart(2, '0');
      // hari terakhir bulan tsb
      const lastDay = new Date(year, m, 0).getDate();
      return {
        min: `${year}-${mStr}-01`,
        max: `${year}-${mStr}-${String(lastDay).padStart(2, '0')}`,
        isMonthRestricted: true
      };
    }
    // Jika di tab Spending Tracker Keseluruhan (selectedMonth='ALL', selectedYear='ALL'), bebas pilih tahun kapanpun!
    if (selectedYear === 'ALL') {
      return {
        min: '2020-01-01',
        max: '2035-12-31',
        isMonthRestricted: false
      };
    }
    return {
      min: `${selectedYear || 2026}-01-01`,
      max: `${selectedYear || 2026}-12-31`,
      isMonthRestricted: false
    };
  }, [selectedMonth, selectedYear]);

  // Reset tanggal jika bulan berubah dan tanggal saat ini berada di luar rentang bulan baru
  React.useEffect(() => {
    if (dateBounds.isMonthRestricted) {
      if (startDate && (startDate < dateBounds.min || startDate > dateBounds.max)) {
        setStartDate('');
      }
      if (endDate && (endDate < dateBounds.min || endDate > dateBounds.max)) {
        setEndDate('');
      }
    }
  }, [dateBounds, startDate, endDate]);

  // Daftar akun unik (Selalu sertakan opsi Tunai / Cash, Bank Jago, Bank Mandiri)
  const availableAccounts = useMemo(() => {
    const set = new Set(['Bank Mandiri', 'Bank Jago', 'Tunai / Cash']);
    transactions.forEach(t => {
      if (t.account) set.add(t.account);
    });
    return Array.from(set);
  }, [transactions]);

  const toggleCategory = (catName) => {
    setSelectedCategories(prev => 
      prev.includes(catName) ? prev.filter(c => c !== catName) : [...prev, catName]
    );
    setCurrentPage(1);
  };

  const toggleAccount = (accName) => {
    setSelectedAccounts(prev => 
      prev.includes(accName) ? prev.filter(a => a !== accName) : [...prev, accName]
    );
    setCurrentPage(1);
  };

  const clearAllFilters = () => {
    setSelectedCategories([]);
    setSelectedAccounts([]);
    setAmountRange('ALL');
    setStartDate('');
    setEndDate('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const activeFilterCount = (selectedCategories.length > 0 ? 1 : 0) + 
                            (selectedAccounts.length > 0 ? 1 : 0) + 
                            (amountRange !== 'ALL' ? 1 : 0) + 
                            (startDate || endDate ? 1 : 0) +
                            (searchQuery.trim() ? 1 : 0);

  // Multi-Sort Toggle:
  // - Klik biasa: Jika field sudah ada, balik ordernya. Jika belum ada, gantikan menjadi sorting utama.
  // - Shift+Klik (atau via Multi-Sort Panel): Menambah level sorting bertingkat (Prioritas 1, 2, dst).
  const handleSort = (field, isMulti = false) => {
    setSortRules(prev => {
      const existingIdx = prev.findIndex(r => r.field === field);
      if (isMulti) {
        if (existingIdx >= 0) {
          const rule = prev[existingIdx];
          if (rule.order === 'desc') {
            const next = [...prev];
            next[existingIdx] = { field, order: 'asc' };
            return next;
          } else {
            // Jika sudah asc, hapus dari multi sort jika masih ada rule lain
            const next = prev.filter(r => r.field !== field);
            return next.length > 0 ? next : [{ field: 'date', order: 'desc' }];
          }
        } else {
          return [...prev, { field, order: field === 'amount' || field === 'date' ? 'desc' : 'asc' }];
        }
      } else {
        // Single sort click
        if (existingIdx === 0) {
          return [{ field, order: prev[0].order === 'asc' ? 'desc' : 'asc' }];
        } else {
          return [{ field, order: field === 'amount' || field === 'date' ? 'desc' : 'asc' }];
        }
      }
    });
    setCurrentPage(1);
  };

  const removeSortRule = (field) => {
    setSortRules(prev => {
      const next = prev.filter(r => r.field !== field);
      return next.length > 0 ? next : [{ field: 'date', order: 'desc' }];
    });
    setCurrentPage(1);
  };

  const toggleSortOrder = (field) => {
    setSortRules(prev => prev.map(r => r.field === field ? { ...r, order: r.order === 'asc' ? 'desc' : 'asc' } : r));
    setCurrentPage(1);
  };

  const filteredTransactions = useMemo(() => {
    const list = transactions.filter(t => {
      const d = new Date(t.date);
      if (selectedYear && selectedYear !== 'ALL' && d.getFullYear() !== Number(selectedYear)) {
        return false;
      }
      if (selectedMonth && selectedMonth !== 'ALL') {
        const txMonth = d.getMonth() + 1;
        if (txMonth !== Number(selectedMonth)) return false;
      }

      // Date Range Filter (YYYY-MM-DD comparison)
      const txDateStr = typeof t.date === 'string' ? t.date.slice(0, 10) : '';
      if (startDate && txDateStr && txDateStr < startDate) {
        return false;
      }
      if (endDate && txDateStr && txDateStr > endDate) {
        return false;
      }

      // Multi Category Filter
      if (selectedCategories.length > 0 && !selectedCategories.includes(t.category)) {
        return false;
      }

      // Multi Account Filter
      if (selectedAccounts.length > 0 && !selectedAccounts.includes(t.account || 'Bank Jago')) {
        return false;
      }

      // Amount Range Filter
      const amt = Number(t.amount || 0);
      if (amountRange === 'UNDER_50K' && amt >= 50000) return false;
      if (amountRange === '50K_200K' && (amt < 50000 || amt > 200000)) return false;
      if (amountRange === '200K_1M' && (amt < 200000 || amt > 1000000)) return false;
      if (amountRange === 'OVER_1M' && amt <= 1000000) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchDesc = (t.description || '').toLowerCase().includes(q);
        const matchCat = (t.category || '').toLowerCase().includes(q);
        const matchAcc = (t.account || '').toLowerCase().includes(q);
        if (!matchDesc && !matchCat && !matchAcc) return false;
      }
      return true;
    });

    // Apply Multi-Level Sorting: Berurutan berdasarkan rules (Prioritas 1 -> Prioritas 2 -> Prioritas 3)
    return list.sort((a, b) => {
      for (const rule of sortRules) {
        let diff = 0;
        if (rule.field === 'date') {
          const timeA = new Date(a.date).getTime();
          const timeB = new Date(b.date).getTime();
          diff = timeA - timeB;
          // Jika tanggal sama persis, urutkan berdasarkan created_at (waktu pencatatan) agar transaksi terbaru berada di atas
          if (diff === 0 && (a.created_at || b.created_at)) {
            const createdA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const createdB = b.created_at ? new Date(b.created_at).getTime() : 0;
            diff = createdA - createdB;
          }
        } else if (rule.field === 'amount') {
          diff = Number(a.amount || 0) - Number(b.amount || 0);
        } else if (rule.field === 'description') {
          diff = (a.description || '').localeCompare(b.description || '');
        } else if (rule.field === 'category') {
          diff = (a.category || '').localeCompare(b.category || '');
        } else if (rule.field === 'account') {
          diff = (a.account || 'Bank Jago').localeCompare(b.account || 'Bank Jago');
        }
        if (diff !== 0) {
          return rule.order === 'asc' ? diff : -diff;
        }
      }
      return 0;
    });
  }, [
    transactions, 
    selectedMonth, 
    selectedCategories, 
    selectedAccounts, 
    amountRange, 
    startDate,
    endDate,
    searchQuery, 
    sortRules, 
    selectedYear
  ]);

  const totalFilteredAmount = useMemo(() => {
    return filteredTransactions.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  }, [filteredTransactions]);

  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage) || 1;
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredTransactions.slice(start, start + itemsPerPage);
  }, [filteredTransactions, currentPage]);

  const getCategoryBadgeClass = (catName) => {
    if (!catName) return 'badge-blue';
    if (catName.includes('Daily Needs') || catName.includes('25%')) return 'badge-rose';
    if (catName.includes('Subscriptions') || catName.includes('11%')) return 'badge-purple';
    if (catName.includes('Shopping') || catName.includes('8%')) return 'badge-amber';
    return 'badge-blue';
  };

  const getShortCatName = (cat) => {
    if (!cat) return 'Uncategorized';
    if (cat.includes('Daily Needs')) return 'Daily Needs';
    if (cat.includes('Subscriptions')) return 'Subscriptions';
    if (cat.includes('Shopping')) return 'Shopping';
    return cat.split(' ')[0];
  };

  return (
    <div className="glass-panel" style={{ padding: '1.25rem', marginBottom: '2rem' }}>
      
      {/* Header bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.2rem' }}>
            Spending Tracker ({filteredTransactions.length})
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Total Terfilter: <strong className="mono-num" style={{ color: '#f43f5e' }}>{displayVal(totalFilteredAmount)}</strong>
          </p>
        </div>

        <button 
          onClick={onAddClick}
          className="btn btn-primary"
          style={{ padding: '0.55rem 1.1rem', fontSize: '0.85rem' }}
        >
          <Plus size={16} />
          Catat Pengeluaran
        </button>
      </div>

      {/* Filter and Search Toolbar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '0.65rem', marginBottom: '0.85rem' }}>
        {/* Search Input */}
        <div style={{ position: 'relative' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input 
            type="text"
            placeholder="Cari transaksi..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            style={{
              width: '100%',
              padding: '0.55rem 0.75rem 0.55rem 2.25rem',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
              fontSize: '0.85rem',
              outline: 'none'
            }}
          />
        </div>

        {/* Multi-Filter Trigger Button */}
        <div>
          <button
            onClick={() => setIsFilterPanelOpen(prev => !prev)}
            style={{
              width: '100%',
              padding: '0.55rem 0.75rem',
              borderRadius: 'var(--radius-md)',
              background: isFilterPanelOpen || activeFilterCount > 0 ? 'rgba(139, 92, 246, 0.2)' : 'rgba(15, 23, 42, 0.95)',
              border: `1px solid ${isFilterPanelOpen || activeFilterCount > 0 ? 'rgba(139, 92, 246, 0.5)' : 'var(--border-subtle)'}`,
              color: isFilterPanelOpen || activeFilterCount > 0 ? '#c4b5fd' : 'var(--text-primary)',
              fontSize: '0.85rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Filter size={14} />
              <span>Multi-Filter</span>
            </div>
            {activeFilterCount > 0 && (
              <span style={{
                background: 'var(--primary-color)',
                color: '#ffffff',
                borderRadius: '50%',
                width: '18px',
                height: '18px',
                fontSize: '0.7rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Quick Sort Dropdown (Preset Cepat & Multi-Sort) */}
        <div>
          <select 
            value={sortRules.length === 1 ? `${sortRules[0].field}-${sortRules[0].order}` : 'CUSTOM_MULTI'}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'CUSTOM_MULTI') {
                return;
              }
              if (val === 'DATE_DESC_AMOUNT_DESC') {
                setSortRules([
                  { field: 'date', order: 'desc' },
                  { field: 'amount', order: 'desc' }
                ]);
              } else if (val === 'CAT_ASC_AMOUNT_DESC') {
                setSortRules([
                  { field: 'category', order: 'asc' },
                  { field: 'amount', order: 'desc' }
                ]);
              } else if (val === 'ACC_ASC_DATE_DESC') {
                setSortRules([
                  { field: 'account', order: 'asc' },
                  { field: 'date', order: 'desc' }
                ]);
              } else {
                const [field, order] = val.split('-');
                setSortRules([{ field, order }]);
              }
              setCurrentPage(1);
            }}
            style={{
              width: '100%',
              padding: '0.55rem 0.75rem',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(15, 23, 42, 0.95)',
              border: '1px solid rgba(139, 92, 246, 0.3)',
              color: '#c4b5fd',
              fontSize: '0.85rem',
              outline: 'none',
              cursor: 'pointer',
              fontWeight: 600
            }}
          >
            {sortRules.length > 1 && (
              <option value="CUSTOM_MULTI">
                ✨ Multi-Sort Kustom ({sortRules.length} level aktif)
              </option>
            )}
            <option value="date-desc">📅 Tanggal: Terbaru dulu</option>
            <option value="date-asc">📅 Tanggal: Terlama dulu</option>
            <option value="DATE_DESC_AMOUNT_DESC">🔥 Multi: Tanggal Baru + Nominal Terbesar</option>
            <option value="CAT_ASC_AMOUNT_DESC">🏷️ Multi: Kelompok Kategori + Nominal Terbesar</option>
            <option value="ACC_ASC_DATE_DESC">💳 Multi: Kelompok Rekening + Tanggal Terbaru</option>
            <option value="amount-desc">💰 Nominal: Terbesar ke Terkecil</option>
            <option value="amount-asc">💰 Nominal: Terkecil ke Terbesar</option>
            <option value="description-asc">🔤 Nama / Deskripsi (A - Z)</option>
            <option value="category-asc">🏷️ Kategori (A - Z)</option>
            <option value="account-asc">💳 Rekening (A - Z)</option>
          </select>
        </div>
      </div>

      {/* Expandable Multi-Filter Drawer */}
      {isFilterPanelOpen && (
        <div style={{
          background: 'rgba(0, 0, 0, 0.4)',
          border: '1px solid rgba(139, 92, 246, 0.25)',
          borderRadius: 'var(--radius-md)',
          padding: '1rem',
          marginBottom: '1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          animation: 'fadeIn 0.2s ease-in-out'
        }}>
          {/* Header Drawer */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              🎯 Pilih Multi-Filter Kombinasi:
            </span>
            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#f43f5e',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem'
                }}
              >
                <X size={12} />
                <span>Reset Semua Filter</span>
              </button>
            )}
          </div>

          {/* 1. Multi Category Filter (Chips) */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
              Kategori ({selectedCategories.length === 0 ? 'Semua Dipilih' : `${selectedCategories.length} Dipilih`}):
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {categories.map(c => {
                const isSelected = selectedCategories.includes(c.name);
                return (
                  <button
                    key={c.name}
                    onClick={() => toggleCategory(c.name)}
                    style={{
                      padding: '0.35rem 0.65rem',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: isSelected ? '1px solid #8b5cf6' : '1px solid rgba(255, 255, 255, 0.08)',
                      background: isSelected ? 'rgba(139, 92, 246, 0.3)' : 'rgba(255, 255, 255, 0.03)',
                      color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {isSelected && <Check size={12} />}
                    <span>{getShortCatName(c.name)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Multi Account Filter (Mandiri vs Jago) */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
              Rekening ({selectedAccounts.length === 0 ? 'Semua Rekening' : selectedAccounts.join(', ')}):
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {availableAccounts.map(acc => {
                const isSelected = selectedAccounts.includes(acc);
                return (
                  <button
                    key={acc}
                    onClick={() => toggleAccount(acc)}
                    style={{
                      padding: '0.35rem 0.65rem',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: isSelected ? '1px solid #06b6d4' : '1px solid rgba(255, 255, 255, 0.08)',
                      background: isSelected ? 'rgba(6, 182, 212, 0.25)' : 'rgba(255, 255, 255, 0.03)',
                      color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {isSelected && <Check size={12} />}
                    <span>{acc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Rentang Tanggal (Date Range: Dari Tanggal - Sampai Tanggal) */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Rentang Tanggal (Dari - Sampai):
              </label>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                {(() => {
                  const now = new Date();
                  const format = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
                  const todayStr = format(now);
                  const past7Str = format(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));

                  const isTodayActive = startDate === todayStr && endDate === todayStr;
                  const is7DaysActive = startDate === past7Str && endDate === todayStr;

                  return (
                    <>
                      {/* Shortcut Hari Ini */}
                      <button
                        type="button"
                        onClick={() => {
                          if (isTodayActive) {
                            setStartDate('');
                            setEndDate('');
                          } else {
                            setStartDate(todayStr);
                            setEndDate(todayStr);
                          }
                          setCurrentPage(1);
                        }}
                        style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: isTodayActive ? 'rgba(234, 179, 8, 0.35)' : 'rgba(255, 255, 255, 0.05)',
                          border: isTodayActive ? '1px solid #fde047' : '1px solid rgba(255, 255, 255, 0.15)',
                          color: isTodayActive ? '#fef08a' : 'var(--text-secondary)',
                          boxShadow: isTodayActive ? '0 0 10px rgba(234, 179, 8, 0.3)' : 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          transition: 'all 0.15s ease'
                        }}
                        title={isTodayActive ? "Klik untuk membatalkan filter Hari Ini" : "Pilih transaksi hari ini saja"}
                      >
                        {isTodayActive && <Check size={11} color="#fde047" />}
                        <span>⚡ Hari Ini</span>
                      </button>

                      {/* Shortcut 7 Hari Terakhir */}
                      <button
                        type="button"
                        onClick={() => {
                          if (is7DaysActive) {
                            setStartDate('');
                            setEndDate('');
                          } else {
                            setStartDate(past7Str);
                            setEndDate(todayStr);
                          }
                          setCurrentPage(1);
                        }}
                        style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: is7DaysActive ? 'rgba(59, 130, 246, 0.35)' : 'rgba(255, 255, 255, 0.05)',
                          border: is7DaysActive ? '1px solid #60a5fa' : '1px solid rgba(255, 255, 255, 0.15)',
                          color: is7DaysActive ? '#bfdbfe' : 'var(--text-secondary)',
                          boxShadow: is7DaysActive ? '0 0 10px rgba(59, 130, 246, 0.3)' : 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          transition: 'all 0.15s ease'
                        }}
                        title={is7DaysActive ? "Klik untuk membatalkan filter 7 Hari" : "Pilih 7 hari terakhir"}
                      >
                        {is7DaysActive && <Check size={11} color="#60a5fa" />}
                        <span>7 Hari</span>
                      </button>
                    </>
                  );
                })()}

                {(startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => { setStartDate(''); setEndDate(''); setCurrentPage(1); }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#f43f5e',
                      fontSize: '0.7rem',
                      cursor: 'pointer',
                      padding: '0.2rem 0.3rem'
                    }}
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
            {dateBounds.isMonthRestricted && (
              <p style={{ fontSize: '0.7rem', color: '#fde047', marginBottom: '0.4rem', opacity: 0.9 }}>
                🔒 Terkunci pada bulan terpilih ({dateBounds.min} s/d {dateBounds.max})
              </p>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>Mulai:</span>
                <input
                  type="date"
                  min={dateBounds.min}
                  max={endDate || dateBounds.max}
                  value={startDate}
                  onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
                  style={{
                    width: '100%',
                    padding: '0.4rem 0.6rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: startDate ? '1px solid #eab308' : '1px solid rgba(255, 255, 255, 0.1)',
                    color: 'var(--text-primary)',
                    fontSize: '0.75rem',
                    outline: 'none'
                  }}
                />
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>Sampai:</span>
                <input
                  type="date"
                  min={startDate || dateBounds.min}
                  max={dateBounds.max}
                  value={endDate}
                  onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                  style={{
                    width: '100%',
                    padding: '0.4rem 0.6rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: endDate ? '1px solid #eab308' : '1px solid rgba(255, 255, 255, 0.1)',
                    color: 'var(--text-primary)',
                    fontSize: '0.75rem',
                    outline: 'none'
                  }}
                />
              </div>
            </div>
          </div>

          {/* 4. Range Nominal */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
              Rentang Nominal Pengeluaran:
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {[
                { id: 'ALL', label: 'Semua Nominal' },
                { id: 'UNDER_50K', label: '< Rp50.000' },
                { id: '50K_200K', label: 'Rp50.000 - Rp200.000' },
                { id: '200K_1M', label: 'Rp200.000 - Rp1.000.000' },
                { id: 'OVER_1M', label: '> Rp1.000.000' }
              ].map(r => {
                const isSelected = amountRange === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => { setAmountRange(r.id); setCurrentPage(1); }}
                    style={{
                      padding: '0.35rem 0.65rem',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: isSelected ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.08)',
                      background: isSelected ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255, 255, 255, 0.03)',
                      color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Active Filter Badges Bar (jika ada filter yang sedang aktif) */}
      {activeFilterCount > 0 && !isFilterPanelOpen && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem', marginBottom: '1rem', fontSize: '0.75rem' }}>
          <span style={{ color: 'var(--text-muted)' }}>Filter Aktif:</span>
          {(startDate || endDate) && (
            <span 
              onClick={() => { setStartDate(''); setEndDate(''); setCurrentPage(1); }}
              style={{
                background: 'rgba(234, 179, 8, 0.2)',
                color: '#fde047',
                padding: '0.2rem 0.5rem',
                borderRadius: 'var(--radius-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'pointer'
              }}
            >
              <span>📅 {startDate || '...'} s/d {endDate || '...'}</span>
              <X size={11} />
            </span>
          )}
          {selectedCategories.map(c => (
            <span 
              key={c}
              onClick={() => toggleCategory(c)}
              style={{
                background: 'rgba(139, 92, 246, 0.2)',
                color: '#c4b5fd',
                padding: '0.2rem 0.5rem',
                borderRadius: 'var(--radius-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'pointer'
              }}
            >
              <span>{getShortCatName(c)}</span>
              <X size={11} />
            </span>
          ))}
          {selectedAccounts.map(a => (
            <span 
              key={a}
              onClick={() => toggleAccount(a)}
              style={{
                background: 'rgba(6, 182, 212, 0.2)',
                color: '#67e8f9',
                padding: '0.2rem 0.5rem',
                borderRadius: 'var(--radius-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'pointer'
              }}
            >
              <span>{a}</span>
              <X size={11} />
            </span>
          ))}
          {amountRange !== 'ALL' && (
            <span 
              onClick={() => setAmountRange('ALL')}
              style={{
                background: 'rgba(16, 185, 129, 0.2)',
                color: '#6ee7b7',
                padding: '0.2rem 0.5rem',
                borderRadius: 'var(--radius-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'pointer'
              }}
            >
              <span>{amountRange === 'UNDER_50K' ? '< 50rb' : amountRange === '50K_200K' ? '50rb-200rb' : amountRange === '200K_1M' ? '200rb-1jt' : '> 1jt'}</span>
              <X size={11} />
            </span>
          )}
          <button
            onClick={clearAllFilters}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '0.725rem',
              cursor: 'pointer',
              textDecoration: 'underline'
            }}
          >
            Reset
          </button>
        </div>
      )}

      {/* Multi-Sort Order Chips Bar (Menampilkan urutan prioritas sorting) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem', marginBottom: '1rem', fontSize: '0.75rem' }}>
        <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <ArrowUpDown size={12} />
          <span>Urutan Sort:</span>
        </span>
        {sortRules.map((rule, idx) => {
          const fieldLabels = {
            date: 'Tanggal',
            amount: 'Nominal',
            description: 'Deskripsi',
            category: 'Kategori',
            account: 'Rekening'
          };
          return (
            <span
              key={rule.field}
              onClick={() => toggleSortOrder(rule.field)}
              style={{
                background: 'rgba(139, 92, 246, 0.15)',
                border: '1px solid rgba(139, 92, 246, 0.3)',
                color: '#ddd6fe',
                padding: '0.2rem 0.5rem',
                borderRadius: 'var(--radius-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'pointer'
              }}
              title={`Prioritas ${idx + 1}. Klik untuk balik arah (${rule.order === 'asc' ? 'Naik' : 'Turun'})`}
            >
              <strong style={{ color: '#a78bfa' }}>#{idx + 1}</strong>
              <span>{fieldLabels[rule.field]}</span>
              {rule.order === 'asc' ? <ArrowUp size={11} color="#10b981" /> : <ArrowDown size={11} color="#f43f5e" />}
              {sortRules.length > 1 && (
                <span 
                  onClick={(e) => { e.stopPropagation(); removeSortRule(rule.field); }}
                  style={{ marginLeft: '0.1rem', cursor: 'pointer', opacity: 0.7 }}
                  title="Hapus level sort ini"
                >
                  &times;
                </span>
              )}
            </span>
          );
        })}
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: '0.2rem' }}>
          (💡 Shift+Klik header tabel untuk multi-sort bertingkat)
        </span>
      </div>

      {/* 1. Mobile Cards View (Visible on Mobile Screens) */}
      <div className="mobile-tx-list">
        {paginatedTransactions.length === 0 ? (
          <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Tidak ada transaksi yang cocok.
          </div>
        ) : (
          paginatedTransactions.map((tx) => (
            <div 
              key={tx.id || `${tx.date}-${tx.description}-${tx.amount}`}
              style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '0.85rem',
                marginBottom: '0.65rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.4rem' }}>
                <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)', lineHeight: 1.35 }}>
                  {tx.description}
                </div>
                <div className="mono-num" style={{ fontWeight: 800, fontSize: '0.95rem', color: '#f8fafc', whiteSpace: 'nowrap' }}>
                  {displayVal(tx.amount)}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <span>{tx.date}</span>
                  {tx.created_at && (
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.06)', padding: '0.05rem 0.3rem', borderRadius: '4px' }}>
                      {new Date(tx.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })}
                    </span>
                  )}
                  <span>&bull;</span>
                  <span>{tx.account || 'Bank Jago'}</span>
                  <span>&bull;</span>
                  <span className={`badge ${getCategoryBadgeClass(tx.category)}`} style={{ padding: '0.15rem 0.45rem', fontSize: '0.68rem' }}>
                    {getShortCatName(tx.category)}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  {onEditTransaction && (
                    <button 
                      onClick={() => handleEditClick(tx)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.2rem' }}
                      title="Edit Transaksi"
                    >
                      <Edit2 size={13} />
                    </button>
                  )}
                  <button 
                    onClick={() => handleDeleteClick(tx)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.2rem' }}
                    title="Hapus"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}

        {/* Total Summary Row for Mobile */}
        {filteredTransactions.length > 0 && (
          <div style={{
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(59, 130, 246, 0.1) 100%)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: 'var(--radius-md)',
            padding: '0.85rem 1rem',
            marginTop: '0.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>
                Total Pengeluaran
              </span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {filteredTransactions.length} transaksi terfilter
              </span>
            </div>
            <div className="mono-num" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#f43f5e' }}>
              {displayVal(totalFilteredAmount)}
            </div>
          </div>
        )}
      </div>

      {/* 2. Desktop Table View (Visible on Desktop / Tablet Screens) */}
      <div className="desktop-tx-table" style={{ width: '100%', overflowX: 'auto' }}>
        <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
          <colgroup>
            <col style={{ width: '170px' }} />
            <col style={{ width: 'auto' }} />
            <col style={{ width: '180px' }} />
            <col style={{ width: '140px' }} />
            <col style={{ width: '150px' }} />
            <col style={{ width: '80px' }} />
          </colgroup>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {(() => {
                const renderThSort = (field, label, align = 'left') => {
                  const ruleIdx = sortRules.findIndex(r => r.field === field);
                  const isSorted = ruleIdx >= 0;
                  const rule = isSorted ? sortRules[ruleIdx] : null;

                  return (
                    <th 
                      key={field}
                      onClick={(e) => handleSort(field, e.shiftKey)}
                      style={{ padding: '0.75rem 1rem', textAlign: align, cursor: 'pointer', userSelect: 'none' }}
                      title={`Klik untuk sort ${label}. Tahan tombol Shift + Klik untuk Multi-Sort bertingkat.`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: align === 'right' ? 'flex-end' : 'flex-start', gap: '0.35rem', color: isSorted ? 'var(--primary-color)' : 'inherit' }}>
                        <span>{label}</span>
                        {isSorted && sortRules.length > 1 && (
                          <span style={{
                            fontSize: '0.65rem',
                            fontWeight: 800,
                            background: 'var(--primary-color)',
                            color: '#ffffff',
                            borderRadius: '50%',
                            width: '15px',
                            height: '15px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            lineHeight: 1
                          }}>
                            {ruleIdx + 1}
                          </span>
                        )}
                        {isSorted ? (
                          rule.order === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />
                        ) : (
                          <ArrowUpDown size={12} opacity={0.4} />
                        )}
                      </div>
                    </th>
                  );
                };

                return (
                  <>
                    {renderThSort('date', 'Tanggal')}
                    {renderThSort('description', 'Deskripsi')}
                    {renderThSort('category', 'Kategori')}
                    {renderThSort('account', 'Rekening')}
                    {renderThSort('amount', 'Nominal', 'right')}
                  </>
                );
              })()}
              <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {paginatedTransactions.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  Tidak ada transaksi yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              paginatedTransactions.map((tx) => (
                <tr 
                  key={tx.id || `${tx.date}-${tx.description}-${tx.amount}`}
                  style={{ 
                    borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                    transition: 'background-color 0.15s ease'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  <td style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-secondary)' }}>
                      <Calendar size={13} style={{ color: 'var(--text-muted)' }} />
                      <span className="mono-num">{tx.date}</span>
                      {tx.created_at && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.05)', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>
                          {new Date(tx.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })}
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: '0.75rem 1rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                    {tx.description}
                  </td>
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <span className={`badge ${getCategoryBadgeClass(tx.category)}`}>
                      {getShortCatName(tx.category)}
                    </span>
                  </td>
                  <td style={{ padding: '0.75rem 1rem', color: 'var(--text-muted)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem' }}>
                      <CreditCard size={13} />
                      <span>{tx.account || 'Bank Jago'}</span>
                    </div>
                  </td>
                  <td className="mono-num" style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 700, color: '#f8fafc' }}>
                    {displayVal(tx.amount)}
                  </td>
                  <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      {onEditTransaction && (
                        <button 
                          onClick={() => handleEditClick(tx)}
                          title="Edit Transaksi"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                            padding: '0.35rem',
                            borderRadius: '6px'
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.color = '#38bdf8'}
                          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                        >
                          <Edit2 size={14} />
                        </button>
                      )}
                      <button 
                        onClick={() => handleDeleteClick(tx)}
                        title="Hapus Transaksi"
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: '0.35rem',
                          borderRadius: '6px'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.color = '#ef4444'}
                        onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {filteredTransactions.length > 0 && (
            <tfoot>
              <tr style={{
                borderTop: '2px solid rgba(255, 255, 255, 0.15)',
                background: 'rgba(255, 255, 255, 0.03)',
                fontWeight: 700
              }}>
                <td colSpan="4" style={{ padding: '0.85rem 1rem', color: 'var(--text-primary)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span>TOTAL PENGELUARAN TERFILTER:</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                      ({filteredTransactions.length} transaksi)
                    </span>
                  </div>
                </td>
                <td className="mono-num" style={{ padding: '0.85rem 1rem', textAlign: 'right', fontSize: '1rem', fontWeight: 800, color: '#f43f5e' }}>
                  {displayVal(totalFilteredAmount)}
                </td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1.25rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-subtle)', fontSize: '0.8rem', color: 'var(--text-secondary)', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span>Halaman {currentPage} dari {totalPages} ({filteredTransactions.length} item)</span>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button 
              className="btn btn-secondary" 
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            >
              Sebelumnya
            </button>
            <button 
              className="btn btn-secondary" 
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (Rendered directly into document.body with createPortal so it's always centered on screen without scrolling) */}
      {txToDelete && typeof document !== 'undefined' && createPortal(
        <div className="modal-backdrop" style={{ zIndex: 9999 }}>
          <div 
            className="glass-panel animate-fade-in" 
            style={{ 
              width: '100%', 
              maxWidth: '440px', 
              padding: '1.5rem', 
              background: 'rgba(15, 23, 42, 0.96)', 
              border: '1px solid rgba(239, 68, 68, 0.35)',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6), 0 0 30px rgba(239, 68, 68, 0.15)'
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.15rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ef4444'
                }}>
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc', margin: 0 }}>
                    Hapus Transaksi?
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                    Tindakan ini tidak dapat dibatalkan
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setTxToDelete(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
                disabled={isDeleting}
              >
                <X size={18} />
              </button>
            </div>

            {/* Transaction Preview Card */}
            <div style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: 'var(--radius-md)',
              padding: '0.85rem 1rem',
              marginBottom: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                  {txToDelete.description}
                </span>
                <span className="mono-num" style={{ fontWeight: 800, color: '#ef4444', fontSize: '0.95rem' }}>
                  {formatIDR(txToDelete.amount)}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                <span>📅 {txToDelete.date}</span>
                <span>•</span>
                <span>🏦 {txToDelete.account || 'Bank Jago'}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setTxToDelete(null)}
                disabled={isDeleting}
                style={{ flex: 1, padding: '0.6rem 1rem', fontSize: '0.85rem' }}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmDelete}
                disabled={isDeleting}
                style={{ 
                  flex: 1, 
                  padding: '0.6rem 1rem', 
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem'
                }}
              >
                <Trash2 size={15} />
                <span>{isDeleting ? 'Menghapus...' : 'Ya, Hapus'}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Berhasil Dihapus */}
      {deletedSuccessTx && typeof document !== 'undefined' && createPortal(
        <div className="modal-backdrop" style={{ zIndex: 9999 }}>
          <div 
            className="glass-panel animate-fade-in" 
            style={{ 
              width: '100%', 
              maxWidth: '420px', 
              padding: '1.5rem', 
              background: 'rgba(15, 23, 42, 0.96)', 
              border: '1px solid rgba(16, 185, 129, 0.35)',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6), 0 0 30px rgba(16, 185, 129, 0.15)'
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.15rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#10b981'
                }}>
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#10b981', margin: 0 }}>
                    Transaksi Berhasil Dihapus!
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                    Data telah dihapus permanen dari Supabase
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setDeletedSuccessTx(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Info Card Transaksi Yang Telah Dihapus */}
            <div style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: 'var(--radius-md)',
              padding: '0.85rem 1rem',
              marginBottom: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                  {deletedSuccessTx.description}
                </span>
                <span className="mono-num" style={{ fontWeight: 800, color: '#94a3b8', fontSize: '0.95rem', textDecoration: 'line-through' }}>
                  {formatIDR(deletedSuccessTx.amount)}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                <span>📅 {deletedSuccessTx.date}</span>
                <span>•</span>
                <span>🏦 {deletedSuccessTx.account || 'Bank Jago'}</span>
              </div>
            </div>

            {/* Tombol OK */}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setDeletedSuccessTx(null)}
              style={{ width: '100%', padding: '0.65rem', fontSize: '0.875rem', fontWeight: 700 }}
            >
              OK, Mengerti
            </button>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
