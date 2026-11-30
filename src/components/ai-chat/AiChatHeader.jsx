import { X, Sparkles, Send } from 'lucide-react';

/** Judul modal + pemilih tab Quick Chat / Gemini Sync (dipindah apa adanya dari GeminiChatSyncModal, Fase 2). */
export default function AiChatHeader({ chat }) {
  const { onClose, activeSubTab, setActiveSubTab } = chat;
  return (
    <>
        {/* Modal Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(139, 92, 246, 0.4)'
            }}>
              <Sparkles size={20} color="#ffffff" />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Gemini AI Quick Chat & Sync
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                Catat pengeluaran santai lewat chat atau paste dari Gemini Web
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab Switcher: Chat Input vs 1-Click Sync Info */}
        <div style={{
          display: 'flex',
          gap: '0.5rem',
          background: 'rgba(0, 0, 0, 0.3)',
          padding: '0.25rem',
          borderRadius: 'var(--radius-md)',
          marginBottom: '1.25rem',
          border: '1px solid rgba(255, 255, 255, 0.05)'
        }}>
          <button
            onClick={() => setActiveSubTab('QUICK_CHAT')}
            style={{
              flex: 1,
              padding: '0.5rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              background: activeSubTab === 'QUICK_CHAT' ? 'var(--primary-color)' : 'transparent',
              color: activeSubTab === 'QUICK_CHAT' ? '#ffffff' : 'var(--text-secondary)',
              fontWeight: 600,
              fontSize: '0.8rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <Send size={14} />
            <span>AI Quick Chat / Paste</span>
          </button>
          <button
            onClick={() => setActiveSubTab('GEMINI_SYNC')}
            style={{
              flex: 1,
              padding: '0.5rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              background: activeSubTab === 'GEMINI_SYNC' ? 'rgba(139, 92, 246, 0.25)' : 'transparent',
              color: activeSubTab === 'GEMINI_SYNC' ? '#a78bfa' : 'var(--text-secondary)',
              fontWeight: 600,
              fontSize: '0.8rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <Sparkles size={14} />
            <span>Cara Sync dari Gemini Web</span>
          </button>
        </div>

    </>
  );
}
