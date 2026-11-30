import { Trash2, Edit2 } from 'lucide-react';

/** Daftar kartu (ponsel) — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxMobileCards({ tv }) {
  const { onEditTransaction, displayVal, handleEditClick, handleDeleteClick, filteredTransactions, totalFilteredAmount, paginatedTransactions, getCategoryBadgeClass, getShortCatName } = tv;
  return (
    <>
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
    </>
  );
}
