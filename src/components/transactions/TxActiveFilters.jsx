import { X } from 'lucide-react';

/** Lencana filter aktif — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxActiveFilters({ tv }) {
  const { selectedCategories, selectedAccounts, amountRange, setAmountRange, startDate, setStartDate, endDate, setEndDate, setCurrentPage, isFilterPanelOpen, toggleCategory, toggleAccount, clearAllFilters, activeFilterCount, getShortCatName } = tv;
  return (
    <>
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
    </>
  );
}
