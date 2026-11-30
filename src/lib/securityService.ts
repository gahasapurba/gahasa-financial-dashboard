import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';

export interface SecurityResult {
  success: boolean;
  error?: string;
  email?: string;
  session?: Session | null;
}

/**
 * Keamanan aplikasi (Fase 1):
 * - Login memakai Supabase Auth (email + password). Database hanya bisa diakses
 *   oleh akun pemilik (RLS, lihat supabase/migrations/*_owner_only_access.sql),
 *   jadi kunci layar ini bukan sekadar tampilan.
 * - PIN Hide/View hanya menyembunyikan nominal di layar. Hash-nya disimpan di
 *   tabel settings yang hanya terbaca setelah login.
 * - Tidak ada hash, password, PIN, atau email yang ditulis di kode: repo publik.
 */

export const AUTH_KEYS = {
  PIN_HASH: 'privacy_pin_hash',
  PRIVACY_UNLOCKED: 'gahasa_finance_privacy_unlocked',
  LAST_EMAIL: 'gahasa_finance_last_email'
};

export const MIN_PASSWORD_LENGTH = 8;

export async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function safeStorage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try { return typeof window === 'undefined' ? null : window[kind]; } catch { return null; }
}

// ---------------------------------------------------------------------------
// Sesi login (Supabase Auth)
// ---------------------------------------------------------------------------

export async function getCurrentSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data?.session || null;
}

export function onAuthChange(callback: (session: Session | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session));
  return () => data.subscription.unsubscribe();
}

export function getLastEmail(): string {
  try { return safeStorage('localStorage')?.getItem(AUTH_KEYS.LAST_EMAIL) || ''; } catch { return ''; }
}

export async function signInWithPassword(email: string, password: string): Promise<SecurityResult> {
  const cleanEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
  if (error) {
    const raw = (error.message || '').toLowerCase();
    if (raw.includes('invalid login')) return { success: false, error: 'Email atau password salah.' };
    if (raw.includes('rate limit') || error.status === 429) return { success: false, error: 'Terlalu banyak percobaan. Tunggu beberapa menit.' };
    return { success: false, error: error.message };
  }
  try { safeStorage('localStorage')?.setItem(AUTH_KEYS.LAST_EMAIL, cleanEmail); } catch { /* opsional */ }
  return { success: true, session: data.session };
}

export async function signOut(): Promise<void> {
  lockPrivacy();
  await supabase.auth.signOut();
}

// ---------------------------------------------------------------------------
// PIN Hide / View (hanya tampilan; butuh sesi login)
// ---------------------------------------------------------------------------

export function isPrivacyUnlocked(): boolean {
  try { return safeStorage('sessionStorage')?.getItem(AUTH_KEYS.PRIVACY_UNLOCKED) === 'true'; } catch { return false; }
}

export function lockPrivacy(): void {
  try { safeStorage('sessionStorage')?.removeItem(AUTH_KEYS.PRIVACY_UNLOCKED); } catch { /* opsional */ }
}

export function unlockPrivacy(): void {
  try { safeStorage('sessionStorage')?.setItem(AUTH_KEYS.PRIVACY_UNLOCKED, 'true'); } catch { /* opsional */ }
}

export async function verifyPrivacyPin(inputPin: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', AUTH_KEYS.PIN_HASH)
    .maybeSingle();
  if (error) throw new Error(`Gagal memeriksa PIN: ${error.message}`);
  const stored = data?.value;
  if (!stored) throw new Error('PIN belum diatur. Gunakan "Lupa PIN" untuk membuatnya.');
  return (await sha256(inputPin)) === stored;
}

// ---------------------------------------------------------------------------
// Pemulihan lewat kode OTP email (Supabase Auth)
// ---------------------------------------------------------------------------

/**
 * Kirim kode OTP ke email. `shouldCreateUser: false` agar email asing tidak
 * bisa membuat akun. Pesan sengaja sama untuk email terdaftar maupun tidak,
 * supaya halaman ini tidak bisa dipakai menebak email pemilik.
 */
export async function sendOtpToEmail(targetEmail: string): Promise<SecurityResult> {
  const email = targetEmail.trim().toLowerCase();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false }
  });
  if (error) {
    const raw = (error.message || '').toLowerCase();
    if (raw.includes('rate limit') || error.status === 429) {
      return { success: false, error: 'Batas pengiriman email tercapai. Harap tunggu 1–2 menit.' };
    }
    // Email tidak terdaftar / pendaftaran dimatikan → tetap tampil "terkirim".
    if (raw.includes('signups not allowed') || raw.includes('not found') || error.status === 422 || error.status === 400) {
      return { success: true, email };
    }
    return { success: false, error: error.message };
  }
  return { success: true, email };
}

/** Verifikasi OTP. Bila benar, pengguna langsung login (sesi Supabase aktif). */
export async function verifyEmailOtp(email: string, token: string): Promise<SecurityResult> {
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: token.trim(),
    type: 'email'
  });
  if (!error && data?.session) {
    try { safeStorage('localStorage')?.setItem(AUTH_KEYS.LAST_EMAIL, email.trim().toLowerCase()); } catch { /* opsional */ }
    return { success: true, session: data.session };
  }
  const raw = (error?.message || '').toLowerCase();
  if (raw.includes('rate limit')) return { success: false, error: 'Batas percobaan tercapai. Harap tunggu 1–2 menit.' };
  return { success: false, error: 'Kode OTP tidak valid atau telah kedaluwarsa. Periksa kembali atau minta kode baru.' };
}

/** Ganti password akun (butuh sesi aktif, mis. sesudah OTP). */
export async function setNewPassword(newPassword: string): Promise<SecurityResult> {
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return { success: false, error: `Password minimal ${MIN_PASSWORD_LENGTH} karakter.` };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    const raw = (error.message || '').toLowerCase();
    if (raw.includes('different from the old')) return { success: false, error: 'Password baru harus berbeda dari password lama.' };
    return { success: false, error: error.message };
  }
  return { success: true };
}

/** Ganti PIN Hide/View (butuh sesi aktif). */
export async function setNewPin(newPin: string): Promise<SecurityResult> {
  if (!/^\d{6}$/.test(newPin)) return { success: false, error: 'PIN harus 6 digit angka.' };
  const { error } = await supabase
    .from('settings')
    .upsert({ key: AUTH_KEYS.PIN_HASH, value: await sha256(newPin), updated_at: new Date().toISOString() });
  if (error) return { success: false, error: `Gagal menyimpan PIN: ${error.message}` };
  return { success: true };
}
