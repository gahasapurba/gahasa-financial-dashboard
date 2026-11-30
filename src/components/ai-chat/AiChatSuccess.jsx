import { X, CheckCircle2, Clock, Receipt } from 'lucide-react';

/** Layar sukses setelah transaksi AI Chat tersimpan (dipindah apa adanya dari GeminiChatSyncModal, Fase 2). */
export default function AiChatSuccess({ chat }) {
  const { submittedBatch, resetForm, handleClose, dayTransactions, totalDaySpent, newBatchIds, batchTotal } = chat;
  return (
    <>
      <div className="modal-backdrop">
        <div 
          className="glass-panel animate-fade-in" 
          style={{ 
            width: '100%', 
            maxWidth: '600px', 
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            padding: '1.75rem', 
            background: 'rgba(15, 23, 42, 0.96)', 
            border: '1px solid rgba(16, 185, 129, 0.35)',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6), 0 0 30px rgba(16, 185, 129, 0.15)'
          }}
        >
          {/* Header Sukses */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'rgba(16, 185, 129, 0.2)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#10b981'
              }}>
                <CheckCircle2 size={22} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#10b981', margin: 0 }}>
                  {submittedBatch.items.length} Pengeluaran Berhasil Disimpan!
                </h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                  Tersimpan di Supabase • Tanggal: {submittedBatch.date}
                </p>
              </div>
            </div>
            <button 
              onClick={handleClose}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
            >
              <X size={20} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.1rem', paddingRight: '0.25rem' }}>
            {/* Box Ringkasan Transaksi yang Baru Ditambahkan lewat AI Chat */}
            <div style={{
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Transaksi Terbaru ({submittedBatch.items.length} Item)
                </span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}>
                  Rp {batchTotal.toLocaleString('id-ID')}
                </span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '160px', overflowY: 'auto', paddingRight: '0.2rem' }}>
                {submittedBatch.items.map((item, idx) => {
                  const itemTime = item.created_at ? new Date(item.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : null;
                  return (
                    <div 
                      key={item.id || idx} 
                      style={{ 
                        display: 'flex', 
                        flexDirection: 'column',
                        gap: '0.3rem',
                        background: 'rgba(0,0,0,0.3)', 
                        padding: '0.6rem 0.75rem', 
                        borderRadius: '6px',
                        border: '1px solid rgba(16, 185, 129, 0.2)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>
                          {item.description}
                        </span>
                        <span style={{ fontWeight: 700, color: '#ffffff', fontSize: '0.9rem' }}>
                          Rp {Number(item.amount).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', fontSize: '0.725rem', color: 'var(--text-secondary)' }}>
                        <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '0.15rem 0.45rem', borderRadius: '4px' }}>
                          🏦 {item.account}
                        </span>
                        <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '0.15rem 0.45rem', borderRadius: '4px' }}>
                          🏷️ {item.category.split('(')[0].trim()}
                        </span>
                        {itemTime && (
                          <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '0.15rem 0.45rem', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                            <Clock size={11} /> {itemTime}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rekap Seluruh Spending 1 Hari Ini */}
            <div style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Receipt size={16} color="var(--primary-color)" />
                  <span style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Semua Pengeluaran Hari Ini ({submittedBatch.date})
                  </span>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {dayTransactions.length} transaksi
                </span>
              </div>

              {/* List Transaksi Hari Ini */}
              <div style={{
                maxHeight: '180px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
                paddingRight: '0.25rem'
              }}>
                {dayTransactions.map((tx, idx) => {
                  const txTime = tx.created_at ? new Date(tx.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';
                  const isCurrent = newBatchIds.has(tx.id);
                  return (
                    <div 
                      key={tx.id || idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.5rem 0.65rem',
                        borderRadius: '6px',
                        background: isCurrent ? 'rgba(16, 185, 129, 0.12)' : 'rgba(0, 0, 0, 0.25)',
                        border: isCurrent ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(255, 255, 255, 0.04)',
                        fontSize: '0.8rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          {txTime}
                        </span>
                        <span style={{ 
                          whiteSpace: 'nowrap', 
                          overflow: 'hidden', 
                          textOverflow: 'ellipsis', 
                          color: isCurrent ? '#34d399' : 'var(--text-primary)',
                          fontWeight: isCurrent ? 600 : 400
                        }}>
                          {tx.description}
                        </span>
                      </div>
                      <span style={{ fontWeight: 700, color: '#ffffff', marginLeft: '0.75rem', flexShrink: 0 }}>
                        Rp {Number(tx.amount || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Total 1 Hari Ini */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: '0.85rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)'
              }}>
                <span style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Total Pengeluaran Hari Ini:
                </span>
                <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#38bdf8' }}>
                  Rp {totalDaySpent.toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </div>

          {/* Action Footer (TIDAK auto-close agar user leluasa membaca) */}
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem', paddingTop: '0.85rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
            <button 
              type="button" 
              onClick={resetForm}
              className="btn btn-secondary"
              style={{ flex: 1, fontSize: '0.85rem' }}
            >
              Ketik Transaksi Lain
            </button>
            <button 
              type="button" 
              onClick={handleClose}
              className="btn btn-primary"
              style={{ flex: 1, fontSize: '0.85rem' }}
            >
              Selesai & Tutup
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
