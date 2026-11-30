import { Trash2, CheckCircle2, Calendar, Clock } from 'lucide-react';

/** Panel AI Quick Chat: tanggal, waktu, input chat, pratinjau hasil parse (dipindah apa adanya dari GeminiChatSyncModal, Fase 2). */
export default function QuickChatPanel({ chat }) {
  const { setParsedItems, categories, selectedDate, defaultTime, inputText, parsedItems, handleTextChange, handleDateChange, handleDefaultTimeChange, handleUpdateItemField, handleRemoveItem, totalAmount } = chat;
  return (
    <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Tanggal & Waktu (Desain selaras dengan tombol Tambah / AddTransactionModal) */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Calendar size={13} color="var(--primary-color)" />
                    <span>Tanggal *</span>
                  </label>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    Jam (Opsional)
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input 
                    type="date"
                    required
                    value={selectedDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    style={{
                      flex: 1.6,
                      boxSizing: 'border-box',
                      padding: '0.7rem 0.85rem',
                      borderRadius: 'var(--radius-md)',
                      background: 'rgba(0, 0, 0, 0.4)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      fontSize: '0.875rem',
                      outline: 'none',
                      height: '44px'
                    }}
                  />
                  <input 
                    type="time"
                    value={defaultTime}
                    onChange={(e) => handleDefaultTimeChange(e.target.value)}
                    placeholder="HH:mm"
                    title="Set jam untuk transaksi hasil chat (opsional)"
                    style={{
                      flex: 1,
                      boxSizing: 'border-box',
                      padding: '0.7rem 0.5rem',
                      borderRadius: 'var(--radius-md)',
                      background: 'rgba(0, 0, 0, 0.4)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      fontSize: '0.875rem',
                      outline: 'none',
                      height: '44px',
                      textAlign: 'center'
                    }}
                  />
                </div>
              </div>

              {/* Chat Input Textarea */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', fontWeight: 500 }}>
                  Ketik / Paste catatan pengeluaran santai kamu di sini:
                </label>
                <textarea 
                  rows={4}
                  value={inputText}
                  onChange={handleTextChange}
                  placeholder="Contoh:&#10;Kopi lokali 44rb jago jam 14:30&#10;Grab 13.100 jago&#10;Makan padang 30rb mandiri, roti o 30k"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(0, 0, 0, 0.4)',
                    border: '1px solid rgba(139, 92, 246, 0.3)',
                    color: 'var(--text-primary)',
                    fontSize: '0.875rem',
                    outline: 'none',
                    resize: 'vertical',
                    fontFamily: 'inherit',
                    lineHeight: 1.5
                  }}
                />
                <span style={{ fontSize: '0.725rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                  💡 Tip: AI otomatis membaca nominal, akun, dan waktu. Anda juga bisa langsung memilih/mengubah Rekening, Kategori, atau Jam di daftar bawah!
                </span>
              </div>

              {/* Parsed Items Preview */}
              {parsedItems.length > 0 && (
                <div style={{ marginTop: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <CheckCircle2 size={15} />
                      Terdeteksi {parsedItems.length} Pengeluaran (Total: Rp{totalAmount.toLocaleString('id-ID')})
                    </span>
                    <button
                      onClick={() => setParsedItems([])}
                      style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.725rem', cursor: 'pointer' }}
                    >
                      Hapus Semua
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '220px', overflowY: 'auto', paddingRight: '0.2rem' }}>
                    {parsedItems.map((item, idx) => {
                      let itemTimeVal = '';
                      if (item.created_at) {
                        const d = new Date(item.created_at);
                        itemTimeVal = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                      }
                      return (
                        <div 
                          key={item.id || idx}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.45rem',
                            padding: '0.65rem 0.75rem',
                            background: 'rgba(255, 255, 255, 0.03)',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                            fontSize: '0.8rem'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                            <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>
                              {item.description}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <span style={{ fontWeight: 700, color: '#10b981', fontSize: '0.9rem' }}>
                                Rp{item.amount.toLocaleString('id-ID')}
                              </span>
                              <button
                                onClick={() => handleRemoveItem(idx)}
                                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.2rem' }}
                                title="Hapus item ini"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          {/* Interactive Selectors: Jam, Akun, Kategori */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {/* Waktu Input */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', background: 'rgba(0,0,0,0.3)', padding: '0.15rem 0.35rem', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.06)' }}>
                              <Clock size={11} color="#fbbf24" />
                              <input 
                                type="time"
                                value={itemTimeVal}
                                onChange={(e) => handleUpdateItemField(idx, 'time', e.target.value)}
                                title="Ubah jam transaksi ini"
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#fbbf24',
                                  fontSize: '0.725rem',
                                  fontFamily: 'monospace',
                                  outline: 'none',
                                  padding: '0',
                                  width: '68px',
                                  cursor: 'pointer'
                                }}
                              />
                            </div>

                            {/* Rekening Select */}
                            <select 
                              value={item.account}
                              onChange={(e) => handleUpdateItemField(idx, 'account', e.target.value)}
                              style={{
                                background: 'rgba(0, 0, 0, 0.35)',
                                border: '1px solid rgba(255, 255, 255, 0.08)',
                                borderRadius: '4px',
                                color: '#06b6d4',
                                fontSize: '0.725rem',
                                padding: '0.2rem 0.4rem',
                                outline: 'none',
                                cursor: 'pointer'
                              }}
                            >
                              <option value="Bank Mandiri" style={{ background: '#0f172a', color: '#fff' }}>🏦 Bank Mandiri</option>
                              <option value="Bank Jago" style={{ background: '#0f172a', color: '#fff' }}>🏦 Bank Jago</option>
                              <option value="Tunai / Cash" style={{ background: '#0f172a', color: '#fff' }}>💵 Tunai / Cash</option>
                            </select>

                            {/* Kategori Select */}
                            <select 
                              value={item.category}
                              onChange={(e) => handleUpdateItemField(idx, 'category', e.target.value)}
                              style={{
                                flex: 1,
                                minWidth: '130px',
                                background: 'rgba(0, 0, 0, 0.35)',
                                border: '1px solid rgba(255, 255, 255, 0.08)',
                                borderRadius: '4px',
                                color: '#a78bfa',
                                fontSize: '0.725rem',
                                padding: '0.2rem 0.4rem',
                                outline: 'none',
                                cursor: 'pointer',
                                textOverflow: 'ellipsis',
                                overflow: 'hidden',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {categories.map(c => (
                                <option key={c.name} value={c.name} style={{ background: '#0f172a', color: '#fff' }}>
                                  🏷️ {c.name.split('(')[0].trim()}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
    </>
  );
}
