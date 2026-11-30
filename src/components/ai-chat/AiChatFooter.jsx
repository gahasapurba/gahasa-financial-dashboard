import { Sparkles } from 'lucide-react';

/** Footer tombol simpan (dipindah apa adanya dari GeminiChatSyncModal, Fase 2). */
export default function AiChatFooter({ chat }) {
  const { onClose, parsedItems, activeSubTab, isSubmitting, handleSaveAll } = chat;
  return (
    <>
        {/* Modal Footer */}
        {activeSubTab === 'QUICK_CHAT' && (
          <div style={{ 
            display: 'flex', 
            justifyContent: 'flex-end', 
            gap: '0.75rem', 
            marginTop: '1.25rem', 
            paddingTop: '1rem', 
            borderTop: '1px solid rgba(255, 255, 255, 0.08)' 
          }}>
            <button 
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              style={{ padding: '0.55rem 1.15rem', fontSize: '0.85rem' }}
            >
              Batal
            </button>
            <button 
              type="button"
              disabled={parsedItems.length === 0 || isSubmitting}
              onClick={handleSaveAll}
              className="btn btn-primary"
              style={{ 
                padding: '0.55rem 1.35rem', 
                fontSize: '0.85rem',
                opacity: parsedItems.length === 0 || isSubmitting ? 0.5 : 1,
                cursor: parsedItems.length === 0 || isSubmitting ? 'not-allowed' : 'pointer',
                background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <Sparkles size={15} />
              <span>{isSubmitting ? 'Menyimpan...' : `Simpan ${parsedItems.length} Transaksi`}</span>
            </button>
          </div>
        )}
    </>
  );
}
