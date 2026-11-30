import { X, Check } from 'lucide-react';

/** Panel Multi-Filter (kategori, rekening, tanggal, nominal) — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxFilterDrawer({ tv }) {
  const { categories, selectedCategories, selectedAccounts, amountRange, setAmountRange, startDate, setStartDate, endDate, setEndDate, setCurrentPage, isFilterPanelOpen, dateBounds, availableAccounts, toggleCategory, toggleAccount, clearAllFilters, activeFilterCount, getShortCatName } = tv;
  return (
    <>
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
    </>
  );
}
