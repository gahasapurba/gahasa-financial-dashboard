/**
 * Tema tampilan: mengikuti pengaturan perangkat sampai pengguna memilih sendiri.
 * Pilihan disimpan di localStorage (`gf_theme_choice`). Skrip kecil di
 * index.html menerapkan tema sebelum halaman tergambar agar tidak berkedip.
 */
export type ThemeChoice = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'gf_theme_choice';
const META_COLORS: Record<Theme, string> = { light: '#eef2f7', dark: '#070b14' };

export function readThemeChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function systemTheme(): Theme {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function resolveTheme(choice: ThemeChoice): Theme {
  return choice === 'system' ? systemTheme() : choice;
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[theme]);
}

export function saveThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch { /* opsional */ }
}

/** Urutan tombol tema: Sistem → Terang → Gelap → Sistem. */
export function nextThemeChoice(c: ThemeChoice): ThemeChoice {
  return c === 'system' ? 'light' : c === 'light' ? 'dark' : 'system';
}

export const THEME_LABEL: Record<ThemeChoice, string> = {
  system: 'Tema: ikuti perangkat',
  light: 'Tema: terang',
  dark: 'Tema: gelap',
};
