import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import PrivacyPinModal from '../components/PrivacyPinModal';
import { isPrivacyUnlocked, lockPrivacy } from '../lib/securityService';

interface PrivacyState {
  /** Nominal disembunyikan (••••) sampai PIN dimasukkan. */
  hideValues: boolean;
  /** Jalankan aksi sensitif; minta PIN dulu bila nominal sedang tersembunyi. */
  requirePin: (action: () => void) => void;
  /** Tombol Privat/Terbuka di header. */
  toggle: () => void;
  /** Dipanggil saat sesi dikunci. */
  hide: () => void;
}

const PrivacyContext = createContext<PrivacyState | null>(null);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hideValues, setHideValues] = useState(() => !isPrivacyUnlocked());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);

  const requirePin = useCallback((action: () => void) => {
    if (!hideValues) {
      action();
      return;
    }
    pending.current = action;
    setIsModalOpen(true);
  }, [hideValues]);

  const hide = useCallback(() => {
    lockPrivacy();
    setHideValues(true);
  }, []);

  const toggle = useCallback(() => {
    if (hideValues) setIsModalOpen(true);
    else hide();
  }, [hideValues, hide]);

  const handleSuccess = () => {
    setHideValues(false);
    const action = pending.current;
    pending.current = null;
    // Jalankan aksi edit/hapus setelah PIN valid (setelah modal tertutup).
    if (action) setTimeout(action, 50);
  };

  const value = useMemo(() => ({ hideValues, requirePin, toggle, hide }), [hideValues, requirePin, toggle, hide]);
  return (
    <PrivacyContext.Provider value={value}>
      {children}
      <PrivacyPinModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); pending.current = null; }}
        onSuccess={handleSuccess}
      />
    </PrivacyContext.Provider>
  );
}

export function usePrivacy(): PrivacyState {
  const ctx = useContext(PrivacyContext);
  if (!ctx) throw new Error('usePrivacy harus di dalam <PrivacyProvider>');
  return ctx;
}
