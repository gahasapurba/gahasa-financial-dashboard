import React, { useState, useEffect } from 'react';
import { Mail, KeyRound, Check, AlertCircle, ArrowLeft, Loader2, ShieldCheck, Lock, RotateCcw, Eye, EyeOff } from 'lucide-react';
import { 
  sendOtpToEmail, 
  verifyEmailOtp, 
  setNewPassword, 
  setNewPin,
  MIN_PASSWORD_LENGTH
} from '../lib/securityService';

/**
 * ResetSecurityModal
 * Modal 2-Tahap Verifikasi Pemulihan Kredensial:
 * Tahap 1: Masukkan email akun -> Kirim OTP (Supabase Auth)
 * Tahap 2: Masukkan kode OTP dari email -> otomatis login
 * Tahap 3: Buat Password Baru ATAU PIN Baru (hanya salah satu sesuai targetMode)
 *
 * targetMode: 'PASSWORD' | 'PIN'
 */
export default function ResetSecurityModal({ isOpen, onClose, targetMode = 'PASSWORD', onSuccess }) {
  const [step, setStep] = useState(1); // 1: Input Email, 2: Input OTP, 3: Set New Secret, 4: Success
  const [emailInput, setEmailInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newSecret, setNewSecret] = useState('');
  const [confirmSecret, setConfirmSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [showConfirmSecret, setShowConfirmSecret] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    let timer;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  if (!isOpen) return null;

  const isPassword = targetMode === 'PASSWORD';
  const titleText = isPassword ? 'Reset Password Login' : 'Reset PIN Hide & View';
  const labelNew = isPassword ? 'Password Baru' : 'PIN Baru (Angka)';

  const handleSendEmail = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await sendOtpToEmail(emailInput);
      if (!res.success) {
        let msg = res.error || 'Email tidak valid atau gagal mengirim OTP!';
        if (msg.toLowerCase().includes('rate limit')) {
          msg = 'Batas pengiriman email tercapai. Harap tunggu sekitar 1–2 menit sebelum meminta kode baru.';
        }
        setErrorMsg(msg);
      } else {
        setStep(2);
        setResendCooldown(30); // 30 detik cooldown
      }
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendEmail = async () => {
    if (resendCooldown > 0 || loading) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await sendOtpToEmail(emailInput);
      if (!res.success) {
        let msg = res.error || 'Gagal mengirim ulang OTP!';
        if (msg.toLowerCase().includes('rate limit')) {
          msg = 'Batas pengiriman email tercapai. Harap tunggu sebentar.';
        }
        setErrorMsg(msg);
      } else {
        setSuccessMsg('Kode OTP baru telah berhasil dikirim ke email!');
        setResendCooldown(45);
        setTimeout(() => setSuccessMsg(''), 4000);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat kirim ulang.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await verifyEmailOtp(emailInput, otpInput);
      if (!res.success) {
        setErrorMsg(res.error || 'Kode OTP salah atau telah kadaluarsa!');
      } else {
        setStep(3);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memverifikasi OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNewSecret = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (isPassword && newSecret.length < MIN_PASSWORD_LENGTH) {
      setErrorMsg(`Password minimal ${MIN_PASSWORD_LENGTH} karakter!`);
      return;
    }
    if (!isPassword && !/^\d{6}$/.test(newSecret)) {
      setErrorMsg('PIN harus 6 digit angka!');
      return;
    }
    if (newSecret !== confirmSecret) {
      setErrorMsg('Konfirmasi sandi tidak sesuai!');
      return;
    }

    setLoading(true);
    try {
      const res = isPassword 
        ? await setNewPassword(newSecret) 
        : await setNewPin(newSecret);

      if (!res.success) {
        setErrorMsg(res.error || 'Gagal menyimpan perubahan ke database!');
      } else {
        setSuccessMsg(`${isPassword ? 'Password login' : 'PIN Hide & View'} berhasil diperbarui!`);
        setStep(4);
        setTimeout(() => {
          if (onSuccess) onSuccess(newSecret);
          handleClose();
        }, 1800);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat menyimpan.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setStep(1);
    setEmailInput('');
    setOtpInput('');
    setNewSecret('');
    setConfirmSecret('');
    setErrorMsg('');
    setSuccessMsg('');
    onClose();
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 10000, background: 'rgba(5, 8, 15, 0.95)', backdropFilter: 'blur(16px)' }}>
      <div 
        className="glass-panel animate-fade-in"
        style={{
          width: '100%',
          maxWidth: '430px',
          padding: '2rem 1.75rem',
          background: 'rgba(15, 23, 42, 0.98)',
          border: '1px solid rgba(59, 130, 246, 0.4)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 35px rgba(59, 130, 246, 0.2)',
          textAlign: 'center'
        }}
      >
        {/* Header Icon */}
        <div style={{
          width: '54px',
          height: '54px',
          borderRadius: '16px',
          background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.25) 0%, rgba(139, 92, 246, 0.25) 100%)',
          border: '1px solid rgba(59, 130, 246, 0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1.25rem',
          color: '#60a5fa'
        }}>
          {step === 1 && <Mail size={26} />}
          {step === 2 && <KeyRound size={26} />}
          {step === 3 && <Lock size={26} />}
          {step === 4 && <ShieldCheck size={28} color="#10b981" />}
        </div>

        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
          {step === 4 ? 'Berhasil Diperbarui!' : titleText}
        </h2>

        {/* Stepper indicator */}
        {step < 4 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', marginBottom: '1.25rem' }}>
            <span style={{ fontSize: '0.72rem', color: step === 1 ? '#60a5fa' : 'var(--text-muted)', fontWeight: step === 1 ? 700 : 500 }}>
              1. Email
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>&rarr;</span>
            <span style={{ fontSize: '0.72rem', color: step === 2 ? '#60a5fa' : 'var(--text-muted)', fontWeight: step === 2 ? 700 : 500 }}>
              2. Kode OTP
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>&rarr;</span>
            <span style={{ fontSize: '0.72rem', color: step === 3 ? '#60a5fa' : 'var(--text-muted)', fontWeight: step === 3 ? 700 : 500 }}>
              3. Set {isPassword ? 'Password' : 'PIN'} Baru
            </span>
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.65rem 0.85rem',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            color: '#ef4444',
            fontSize: '0.78rem',
            textAlign: 'left',
            marginBottom: '1rem'
          }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Success Alert */}
        {successMsg && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.65rem 0.85rem',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(16, 185, 129, 0.15)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#34d399',
            fontSize: '0.8rem',
            textAlign: 'left',
            marginBottom: '1rem'
          }}>
            <Check size={16} style={{ flexShrink: 0 }} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* TAHAP 1: Input Email */}
        {step === 1 && (
          <form onSubmit={handleSendEmail} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Masukkan email pemulihan yang terdaftar untuk menerima kode verifikasi OTP.
            </p>
            <input 
              type="email"
              required
              autoFocus
              placeholder="contoh: nama@email.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(0, 0, 0, 0.45)',
                border: '1px solid var(--border-subtle)',
                color: '#fff',
                fontSize: '0.9rem',
                outline: 'none'
              }}
            />
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
              <button 
                type="button" 
                onClick={handleClose} 
                className="btn btn-secondary" 
                style={{ flex: 1, padding: '0.7rem' }}
              >
                Batal
              </button>
              <button 
                type="submit" 
                disabled={loading} 
                className="btn btn-primary" 
                style={{ flex: 1.5, padding: '0.7rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                <span>{loading ? 'Mengirim...' : 'Kirim Kode OTP'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAHAP 2: Masukkan Kode OTP */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Kode OTP telah dikirim ke <b>{emailInput}</b>.<br />
              <span style={{ color: '#60a5fa', fontSize: '0.75rem' }}>
                💡 <i>Buka email, salin <b>8 digit kode angka (token)</b> yang ada di email, lalu ketikkan di bawah ini:</i>
              </span>
            </p>
            <input 
              type="text"
              inputMode="numeric"
              required
              autoFocus
              maxLength={8}
              placeholder="12345678"
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value.replace(/\s+/g, '').slice(0, 8))}
              style={{
                width: '100%',
                padding: '0.85rem 1rem',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(0, 0, 0, 0.45)',
                border: '1px solid rgba(59, 130, 246, 0.5)',
                color: '#60a5fa',
                fontSize: '1.35rem',
                letterSpacing: '0.25em',
                fontWeight: 800,
                textAlign: 'center',
                outline: 'none'
              }}
            />
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
              <button 
                type="button" 
                onClick={() => setStep(1)} 
                className="btn btn-secondary" 
                style={{ flex: 1, padding: '0.7rem' }}
              >
                <ArrowLeft size={14} /> Kembali
              </button>
              <button 
                type="submit" 
                disabled={loading} 
                className="btn btn-primary" 
                style={{ flex: 1.5, padding: '0.7rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                <span>{loading ? 'Memeriksa...' : 'Verifikasi OTP'}</span>
              </button>
            </div>

            {/* Tombol Kirim Ulang Email jika belum masuk */}
            <div style={{ marginTop: '0.5rem', textAlign: 'center' }}>
              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={handleResendEmail}
                style={{
                  background: 'none',
                  border: 'none',
                  color: resendCooldown > 0 ? 'var(--text-muted)' : '#60a5fa',
                  fontSize: '0.78rem',
                  cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  textDecoration: resendCooldown > 0 ? 'none' : 'underline'
                }}
              >
                <RotateCcw size={13} className={loading ? 'animate-spin' : ''} />
                <span>
                  {resendCooldown > 0 
                    ? `Kirim ulang email dalam ${resendCooldown}s` 
                    : 'Belum menerima email? Kirim ulang kode OTP'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* TAHAP 3: Buat Password / PIN Baru */}
        {step === 3 && (
          <form onSubmit={handleSaveNewSecret} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Verifikasi berhasil! Silakan tentukan <b>{labelNew}</b> baru Anda:
            </p>
            <div style={{ position: 'relative' }}>
              <input 
                type={showSecret ? 'text' : (isPassword ? 'password' : 'password')}
                inputMode={isPassword ? 'text' : 'numeric'}
                pattern={isPassword ? undefined : '[0-9]*'}
                maxLength={isPassword ? undefined : 6}
                required
                autoFocus
                placeholder={`Ketik ${labelNew}`}
                value={newSecret}
                onChange={(e) => setNewSecret(isPassword ? e.target.value : e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{
                  width: '100%',
                  padding: '0.75rem 2.75rem 0.75rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(0, 0, 0, 0.45)',
                  border: '1px solid var(--border-subtle)',
                  color: '#fff',
                  fontSize: '1rem',
                  letterSpacing: isPassword ? 'normal' : '0.25em',
                  fontWeight: 600,
                  outline: 'none',
                  textAlign: isPassword ? 'left' : 'center'
                }}
              />
              <button
                type="button"
                onClick={() => setShowSecret(!showSecret)}
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '0.2rem'
                }}
                title={showSecret ? 'Sembunyikan' : 'Lihat'}
              >
                {showSecret ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div style={{ position: 'relative' }}>
              <input 
                type={showConfirmSecret ? 'text' : (isPassword ? 'password' : 'password')}
                inputMode={isPassword ? 'text' : 'numeric'}
                pattern={isPassword ? undefined : '[0-9]*'}
                maxLength={isPassword ? undefined : 6}
                required
                placeholder={`Ulangi ${labelNew}`}
                value={confirmSecret}
                onChange={(e) => setConfirmSecret(isPassword ? e.target.value : e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{
                  width: '100%',
                  padding: '0.75rem 2.75rem 0.75rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(0, 0, 0, 0.45)',
                  border: '1px solid var(--border-subtle)',
                  color: '#fff',
                  fontSize: '1rem',
                  letterSpacing: isPassword ? 'normal' : '0.25em',
                  fontWeight: 600,
                  outline: 'none',
                  textAlign: isPassword ? 'left' : 'center'
                }}
              />
              <button
                type="button"
                onClick={() => setShowConfirmSecret(!showConfirmSecret)}
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '0.2rem'
                }}
                title={showConfirmSecret ? 'Sembunyikan' : 'Lihat'}
              >
                {showConfirmSecret ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <button 
              type="submit" 
              disabled={loading} 
              className="btn btn-primary" 
              style={{ width: '100%', padding: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', marginTop: '0.3rem' }}
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              <span>{loading ? 'Menyimpan ke Cloud...' : `Simpan ${labelNew}`}</span>
            </button>
          </form>
        )}

        {/* TAHAP 4: Sukses Selesai */}
        {step === 4 && (
          <div style={{ padding: '1rem 0' }}>
            <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              {isPassword 
                ? 'Password berhasil diubah! Mengarahkan Anda kembali ke layar login untuk login ulang...' 
                : 'PIN berhasil diubah! Mengarahkan Anda kembali ke popup PIN untuk membuka nominal...'}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
