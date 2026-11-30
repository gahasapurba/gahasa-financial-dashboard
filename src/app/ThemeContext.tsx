import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyTheme, nextThemeChoice, readThemeChoice, resolveTheme, saveThemeChoice, type Theme, type ThemeChoice } from '../lib/theme';

interface ThemeState { choice: ThemeChoice; theme: Theme; cycle: () => void; setChoice: (c: ThemeChoice) => void }
const ThemeContext = createContext<ThemeState | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(readThemeChoice);
  const [theme, setTheme] = useState<Theme>(() => resolveTheme(readThemeChoice()));

  useEffect(() => {
    const t = resolveTheme(choice);
    setTheme(t);
    applyTheme(t);
    if (choice !== 'system') return;
    // Ikuti perubahan tema perangkat secara langsung.
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => { const s = resolveTheme('system'); setTheme(s); applyTheme(s); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [choice]);

  const setChoice = useCallback((c: ThemeChoice) => { saveThemeChoice(c); setChoiceState(c); }, []);
  const cycle = useCallback(() => setChoice(nextThemeChoice(choice)), [choice, setChoice]);

  const value = useMemo(() => ({ choice, theme, cycle, setChoice }), [choice, theme, cycle, setChoice]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme harus di dalam <ThemeProvider>');
  return ctx;
}
