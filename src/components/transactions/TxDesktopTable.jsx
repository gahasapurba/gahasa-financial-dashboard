import { Trash2, Edit2, Calendar, CreditCard, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

/** Tabel (desktop/tablet) — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxDesktopTable({ tv }) {
  const { onEditTransaction, displayVal, sortRules, handleEditClick, handleDeleteClick, handleSort, filteredTransactions, totalFilteredAmount, paginatedTransactions, getCategoryBadgeClass, getShortCatName } = tv;
  return (
    <>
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
    </>
  );
}
