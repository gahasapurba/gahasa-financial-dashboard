import { Trash2, X, AlertTriangle } from 'lucide-react';
import { createPortal } from 'react-dom';
import { formatIDR } from '../../lib/dataStore';

/** Modal konfirmasi hapus (portal ke body) — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxDeleteConfirm({ tv }) {
  const { txToDelete, setTxToDelete, isDeleting, confirmDelete } = tv;
  return (
    <>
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
    </>
  );
}
