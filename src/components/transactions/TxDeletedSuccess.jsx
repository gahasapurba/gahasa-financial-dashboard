import { X, CheckCircle2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { formatIDR } from '../../lib/dataStore';

/** Modal sukses dihapus (portal ke body) — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxDeletedSuccess({ tv }) {
  const { deletedSuccessTx, setDeletedSuccessTx } = tv;
  return (
    <>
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
    </>
  );
}
