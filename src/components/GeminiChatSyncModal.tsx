import AiChatSuccess from './ai-chat/AiChatSuccess';
import AiChatHeader from './ai-chat/AiChatHeader';
import QuickChatPanel from './ai-chat/QuickChatPanel';
import GeminiSyncPanel from './ai-chat/GeminiSyncPanel';
import AiChatFooter from './ai-chat/AiChatFooter';
import { useAiChat, type AiChatProps } from './ai-chat/useAiChat';

/**
 * Modal AI Quick Chat / Gemini Sync. Logika di useAiChat, parser di
 * lib/chatParser, tampilan di folder ai-chat/.
 */
function GeminiChatSyncModalContent(props: AiChatProps) {
  const chat = useAiChat(props);

  // Tampilan sukses (tidak auto-close)
  if (chat.submittedBatch) return <AiChatSuccess chat={chat} />;

  return (
    <div className="modal-backdrop">
      <div
        className="glass-panel animate-fade-in"
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '1.75rem',
          background: 'rgba(15, 23, 42, 0.96)',
          border: '1px solid rgba(139, 92, 246, 0.3)',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6), 0 0 30px rgba(139, 92, 246, 0.15)'
        }}
      >
        <AiChatHeader chat={chat} />

        {/* Content Area */}
        <div style={{ flex: 1, overflowY: 'auto', paddingRight: '0.25rem' }}>
          {chat.activeSubTab === 'QUICK_CHAT' ? <QuickChatPanel chat={chat} /> : <GeminiSyncPanel chat={chat} />}
        </div>

        <AiChatFooter chat={chat} />
      </div>
    </div>
  );
}

// Isi modal dipasang hanya saat terbuka: semua hook berjalan dengan urutan tetap
// dan form selalu mulai bersih setiap kali modal dibuka.
export default function GeminiChatSyncModal(props: AiChatProps) {
  return props.isOpen ? <GeminiChatSyncModalContent {...props} /> : null;
}
