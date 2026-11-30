import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type ToastKind = 'error' | 'success' | 'info';
interface Toast { id: number; message: string; kind: ToastKind }

const ToastContext = createContext<((message: string, kind?: ToastKind) => void) | null>(null);

const COLORS: Record<ToastKind, { bg: string; border: string; text: string }> = {
  error: { bg: 'rgba(127, 29, 29, 0.95)', border: 'rgba(239, 68, 68, 0.6)', text: '#fee2e2' },
  success: { bg: 'rgba(6, 78, 59, 0.95)', border: 'rgba(16, 185, 129, 0.6)', text: '#d1fae5' },
  info: { bg: 'rgba(30, 41, 59, 0.95)', border: 'rgba(148, 163, 184, 0.5)', text: '#e2e8f0' },
};

/** Pengganti window.alert: pesan tidak memblokir layar dan bisa dibaca pembaca layar. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts(list => list.filter(t => t.id !== id)), []);
  const notify = useCallback((message: string, kind: ToastKind = 'error') => {
    const id = Date.now() + Math.random();
    setToasts(list => [...list, { id, message, kind }]);
    setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4000);
  }, [dismiss]);

  const value = useMemo(() => notify, [notify]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="assertive"
        style={{ position: 'fixed', left: '50%', bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)', transform: 'translateX(-50%)', zIndex: 10000, display: 'flex', flexDirection: 'column', gap: '0.5rem', width: 'min(92vw, 460px)', pointerEvents: 'none' }}
      >
        {toasts.map(t => (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'flex-start', gap: '0.75rem', padding: '0.75rem 1rem', borderRadius: '12px', background: COLORS[t.kind].bg, border: `1px solid ${COLORS[t.kind].border}`, color: COLORS[t.kind].text, fontSize: '0.85rem', lineHeight: 1.45, boxShadow: '0 12px 30px rgba(0,0,0,0.45)' }}
          >
            <span style={{ flex: 1, overflowWrap: 'anywhere' }}>{t.message}</span>
            <button
              type="button"
              aria-label="Tutup pesan"
              onClick={() => dismiss(t.id)}
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '1rem', lineHeight: 1, padding: 0 }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast harus di dalam <ToastProvider>');
  return ctx;
}
