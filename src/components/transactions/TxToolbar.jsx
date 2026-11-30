import { Search, Filter } from 'lucide-react';

/** Pencarian, tombol Multi-Filter, sort cepat — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxToolbar({ tv }) {
  const { searchQuery, setSearchQuery, sortRules, setSortRules, setCurrentPage, isFilterPanelOpen, setIsFilterPanelOpen, activeFilterCount } = tv;
  return (
    <>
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
    </>
  );
}
