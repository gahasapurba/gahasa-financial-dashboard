import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getCurrentSession, onAuthChange, signOut } from '../lib/securityService';

interface AuthState {
  /** true sampai sesi Supabase Auth terkonfirmasi. */
  isLocked: boolean;
  /** true selama sesi tersimpan sedang diperiksa (sekali saat aplikasi dibuka). */
  checking: boolean;
  unlock: () => void;
  lock: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children, onLocked }: { children: ReactNode; onLocked?: () => void }) {
  const queryClient = useQueryClient();
  const [isLocked, setIsLocked] = useState(true);
  const [checking, setChecking] = useState(true);

  const clear = useCallback(() => {
    // Data keuangan tidak boleh tertinggal di memori setelah terkunci.
    queryClient.clear();
    onLocked?.();
  }, [queryClient, onLocked]);

  // Pulihkan sesi tersimpan, dan kunci lagi bila sesi berakhir
  // (logout, token kedaluwarsa, atau logout dari tab lain).
  useEffect(() => {
    let active = true;
    getCurrentSession()
      .then(session => { if (active && session) setIsLocked(false); })
      .finally(() => { if (active) setChecking(false); });
    const unsubscribe = onAuthChange(session => {
      if (!session) {
        setIsLocked(true);
        clear();
      }
    });
    return () => { active = false; unsubscribe(); };
  }, [clear]);

  const lock = useCallback(async () => {
    setIsLocked(true);
    clear();
    try { await signOut(); } catch (err) { console.error('Gagal logout:', err); }
  }, [clear]);

  const value = useMemo(() => ({ isLocked, checking, unlock: () => setIsLocked(false), lock }), [isLocked, checking, lock]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus di dalam <AuthProvider>');
  return ctx;
}
