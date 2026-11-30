import { Copy, Check, Info } from 'lucide-react';

/** Panel cara sync dari Gemini Web + template prompt (dipindah apa adanya dari GeminiChatSyncModal, Fase 2). */
export default function GeminiSyncPanel({ chat }) {
  const { copiedPrompt, geminiPromptTemplate, handleCopyPrompt } = chat;
  return (
    <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0.5rem 0' }}>
              <div style={{
                background: 'rgba(139, 92, 246, 0.1)',
                border: '1px solid rgba(139, 92, 246, 0.25)',
                borderRadius: 'var(--radius-md)',
                padding: '1rem',
                fontSize: '0.825rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.6
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, color: '#c4b5fd', marginBottom: '0.4rem' }}>
                  <Info size={16} />
                  <span>Cara Mudah Chat di Gemini Web Lalu Sync ke Dashboard:</span>
                </div>
                <ol style={{ paddingLeft: '1.25rem', margin: 0 }}>
                  <li>Buka chat Gemini kamu di <strong>gemini.google.com</strong> seperti biasa.</li>
                  <li>Ketik pengeluaran harianmu dengan santai.</li>
                  <li>Minta Gemini memberikan ringkasan (atau gunakan prompt template di bawah).</li>
                  <li>Copy teks ringkasannya, lalu paste di tab <strong>"AI Quick Chat / Paste"</strong> di aplikasi ini.</li>
                  <li>Klik <strong>Simpan Transaksi</strong> — data otomatis masuk ke Supabase & grafik dashboard!</li>
                </ol>
              </div>

              {/* Template Prompt Card */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', fontWeight: 600 }}>
                  Prompt Template untuk Chat Gemini Web:
                </label>
                <div style={{
                  position: 'relative',
                  background: 'rgba(0, 0, 0, 0.5)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.85rem 1rem',
                  fontSize: '0.8rem',
                  color: 'var(--text-primary)',
                  fontFamily: 'monospace',
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.5
                }}>
                  {geminiPromptTemplate}
                  <button
                    onClick={handleCopyPrompt}
                    style={{
                      position: 'absolute',
                      top: '0.65rem',
                      right: '0.65rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.35rem 0.65rem',
                      borderRadius: 'var(--radius-sm)',
                      background: copiedPrompt ? '#10b981' : 'rgba(255, 255, 255, 0.1)',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '0.725rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {copiedPrompt ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedPrompt ? 'Tersalin!' : 'Salin Prompt'}</span>
                  </button>
                </div>
              </div>
            </div>
    </>
  );
}
