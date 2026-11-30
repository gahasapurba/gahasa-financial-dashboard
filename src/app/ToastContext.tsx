import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

type ToastKind = 'error' | 'success' | 'info';
interface Toast { id: number; message: string; kind: ToastKind }

const ToastContext = createContext<((message: string, kind?: ToastKind) => void) | null>(null);
const ToastClearContext = createContext<(() => void) | null>(null);

/** Pengganti window.alert: pesan tidak memblokir layar dan dibaca pembaca layar. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts(list => list.filter(t => t.id !== id)), []);
  const notify = useCallback((message: string, kind: ToastKind = 'error') => {
    const id = Date.now() + Math.random();
    setToasts(list => [...list, { id, message, kind }]);
    setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4000);
  }, [dismiss]);

  const clearAll = useCallback(() => setToasts([]), []);
  const value = useMemo(() => notify, [notify]);
  return (
    <ToastContext.Provider value={value}>
      <ToastClearContext.Provider value={clearAll}>
      {children}
      </ToastClearContext.Provider>
      <div className="gf-toasts" aria-live="assertive">
        {toasts.map(t => (
          <div key={t.id} className={`gf-toast gf-toast--${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
            <span>{t.message}</span>
            <button type="button" className="gf-btn gf-btn--ghost gf-iconbtn gf-btn--sm" aria-label="Tutup pesan" onClick={() => dismiss(t.id)}>
              <X size={14} />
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

/** Hapus semua toast (dipakai saat aplikasi dikunci agar isi pesan tidak tertinggal). */
export function useClearToasts() {
  const ctx = useContext(ToastClearContext);
  if (!ctx) throw new Error('useClearToasts harus di dalam <ToastProvider>');
  return ctx;
}
