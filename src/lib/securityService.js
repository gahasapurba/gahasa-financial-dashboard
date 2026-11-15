import { supabase } from './supabaseClient';

export const AUTH_KEYS = {
  PASSWORD_HASH: 'auth_password_hash',
  PIN_HASH: 'privacy_pin_hash',
  RECOVERY_EMAIL: 'recovery_email',
  SESSION_UNLOCKED: 'gahasa_finance_session_unlocked',
  PRIVACY_UNLOCKED: 'gahasa_finance_privacy_unlocked'
};

// Fallback hashes jika offline / error jaringan
export const FALLBACK_HASHES = {
  [AUTH_KEYS.PASSWORD_HASH]: '***REMOVED***', // '***REMOVED***'
  [AUTH_KEYS.PIN_HASH]: '***REMOVED***', // '0'
  [AUTH_KEYS.RECOVERY_EMAIL]: '***REMOVED***'
};

/**
 * SHA-256 Hash helper menggunakan browser native Web Crypto API
 */
export async function sha256(text) {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Ambil setting dari Supabase (dengan cache localStorage & fallback)
 */
export async function getSecuritySetting(key) {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', key)
      .maybeSingle();

    if (!error && data?.value) {
      localStorage.setItem(`gahasa_${key}`, data.value);
      return data.value;
    }
  } catch (err) {
    console.warn(`[Security] Gagal fetch ${key} dari Supabase:`, err);
  }

  // Cek cache lokal
  const cached = localStorage.getItem(`gahasa_${key}`);
  if (cached) return cached;

  return FALLBACK_HASHES[key] || '';
}

/**
 * Simpan update setting ke Supabase dan localStorage
 */
export async function updateSecuritySetting(key, value) {
  localStorage.setItem(`gahasa_${key}`, value);
  try {
    const { error } = await supabase
      .from('settings')
      .upsert({
        key,
        value,
        updated_at: new Date().toISOString()
      });
    if (error) throw error;
    return { success: true };
  } catch (err) {
    console.error(`[Security] Gagal update ${key} ke Supabase:`, err);
    return { success: false, error: err.message };
  }
}

/**
 * Cek sesi login
 */
export function isSessionUnlocked() {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem(AUTH_KEYS.SESSION_UNLOCKED) === 'true';
}

export function lockSession() {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(AUTH_KEYS.SESSION_UNLOCKED);
}

export function unlockSession() {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(AUTH_KEYS.SESSION_UNLOCKED, 'true');
}

/**
 * Cek sesi unlock privasi (Hide / View PIN)
 */
export function isPrivacyUnlocked() {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem(AUTH_KEYS.PRIVACY_UNLOCKED) === 'true';
}

export function lockPrivacy() {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(AUTH_KEYS.PRIVACY_UNLOCKED);
}

export function unlockPrivacy() {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(AUTH_KEYS.PRIVACY_UNLOCKED, 'true');
}

/**
 * Verifikasi Password Login
 */
export async function verifyLoginPassword(inputPassword) {
  const inputHash = await sha256(inputPassword);
  const correctHash = await getSecuritySetting(AUTH_KEYS.PASSWORD_HASH);
  return inputHash === correctHash;
}

/**
 * Verifikasi PIN Hide/View
 */
export async function verifyPrivacyPin(inputPin) {
  const inputHash = await sha256(inputPin);
  const correctHash = await getSecuritySetting(AUTH_KEYS.PIN_HASH);
  return inputHash === correctHash;
}

/**
 * Kirim OTP ke email via Supabase Auth
 */
export async function sendOtpToEmail(targetEmail) {
  const validEmail = await getSecuritySetting(AUTH_KEYS.RECOVERY_EMAIL);
  
  // Validasi email harus sesuai dengan yang terdaftar
  if (targetEmail.trim().toLowerCase() !== validEmail.trim().toLowerCase()) {
    return { 
      success: false, 
      error: 'Email yang Anda masukkan tidak terdaftar sebagai email pemulihan!' 
    };
  }

  try {
    const redirectUrl = typeof window !== 'undefined' 
      ? window.location.origin 
      : 'https://gahasa-financial-dashboard-app.netlify.app';

    const { error } = await supabase.auth.signInWithOtp({
      email: validEmail.trim().toLowerCase(),
      options: {
        emailRedirectTo: redirectUrl
      }
    });
    if (error) throw error;
    return { success: true, email: validEmail };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Verifikasi OTP yang diterima di email
 */
export async function verifyEmailOtp(email, token) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanToken = token.trim();

  // Supabase Auth bisa mengklasifikasikan OTP sebagai 'email', 'magiclink', 'signup', atau 'recovery'
  const otpTypes = ['email', 'magiclink', 'signup', 'recovery'];
  let lastError = null;

  for (const type of otpTypes) {
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanToken,
        type
      });
      if (!error && data?.session) {
        return { success: true, session: data.session };
      }
      if (!error && data?.user) {
        return { success: true, session: data };
      }
      if (error) {
        lastError = error;
      }
    } catch (err) {
      lastError = err;
    }
  }

  let finalMsg = 'Kode OTP salah atau telah kadaluarsa. Silakan minta kode baru.';
  if (lastError?.message) {
    const raw = lastError.message.toLowerCase();
    if (raw.includes('expired') || raw.includes('invalid')) {
      finalMsg = 'Kode OTP tidak valid atau telah kadaluarsa! Silakan periksa kembali atau minta kode baru.';
    } else if (raw.includes('rate limit')) {
      finalMsg = 'Batas pengiriman email tercapai. Harap tunggu 1–2 menit.';
    }
  }

  return { 
    success: false, 
    error: finalMsg
  };
}

/**
 * Set Password Baru (setelah verifikasi OTP berhasil)
 */
export async function setNewPassword(newPassword) {
  const newHash = await sha256(newPassword);
  return await updateSecuritySetting(AUTH_KEYS.PASSWORD_HASH, newHash);
}

/**
 * Set PIN Baru (setelah verifikasi OTP berhasil)
 */
export async function setNewPin(newPin) {
  const newHash = await sha256(newPin);
  return await updateSecuritySetting(AUTH_KEYS.PIN_HASH, newHash);
}
