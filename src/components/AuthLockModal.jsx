import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { signInWithPassword, getLastEmail } from '../lib/securityService';
import ResetSecurityModal from './ResetSecurityModal';

export default function AuthLockModal({ isOpen, onUnlock }) {
  const [email, setEmail] = useState(() => getLastEmail());
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);

  useEffect(() => {
    setEmail(getLastEmail());
    setPassword('');
    setErrorMsg('');
    setShowPassword(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await signInWithPassword(email, password);
      if (res.success) {
        setPassword('');
        if (onUnlock) onUnlock();
      } else {
        setErrorMsg(res.error || 'Login gagal. Coba lagi atau gunakan opsi pemulihan email.');
        setPassword('');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memverifikasi password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="modal-backdrop" style={{ zIndex: 9999, background: 'rgba(9, 13, 22, 0.96)', backdropFilter: 'blur(20px)' }}>
        <div 
          className="glass-panel animate-fade-in" 
          style={{ 
            width: '100%', 
            maxWidth: '410px', 
            padding: '2.25rem 1.75rem', 
            background: 'rgba(15, 23, 42, 0.98)', 
            border: '1px solid rgba(16, 185, 129, 0.35)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 35px rgba(16, 185, 129, 0.15)',
            textAlign: 'center'
          }}
        >
          {/* Logo / Lock Icon */}
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(59, 130, 246, 0.25) 100%)',
            border: '1px solid rgba(16, 185, 129, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.25rem',
            color: '#10b981',
            boxShadow: '0 8px 20px rgba(16, 185, 129, 0.2)'
          }}>
            <Lock size={28} />
          </div>

          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.4rem', letterSpacing: '-0.02em' }}>
            Buka Kunci Portofolio
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            Masuk dengan email dan password akun Anda untuk mengakses rincian saldo dan kekayaan finansial.
          </p>

          {errorMsg && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              padding: '0.6rem 0.85rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#ef4444',
              fontSize: '0.8rem',
              marginBottom: '1.25rem'
            }}>
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <input
              type="email"
              required
              autoComplete="username"
              autoFocus={!email}
              placeholder="Email"
              aria-label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{
                width: '100%',
                padding: '0.85rem 1rem',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(0, 0, 0, 0.45)',
                border: '1px solid var(--border-subtle)',
                color: '#ffffff',
                fontSize: '0.95rem',
                textAlign: 'center',
                outline: 'none'
              }}
            />
            <div style={{ position: 'relative' }}>
              <input 
                type={showPassword ? 'text' : 'password'}
                autoFocus={!!email}
                required
                autoComplete="current-password"
                aria-label="Password"
                placeholder="Masukkan Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.85rem 3rem 0.85rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(0, 0, 0, 0.45)',
                  border: '1px solid var(--border-subtle)',
                  color: '#ffffff',
                  fontSize: '1.05rem',
                  textAlign: 'center',
                  outline: 'none',
                  fontWeight: 600
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '0.85rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '0.2rem'
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="btn btn-primary"
              style={{ width: '100%', padding: '0.85rem', fontSize: '0.95rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              <span>{loading ? 'Memverifikasi...' : 'Buka Kunci'}</span>
            </button>
          </form>

          {/* Opsi Lupa / Reset Password via Email OTP */}
          <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <button
              type="button"
              onClick={() => setIsResetOpen(true)}
              style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '0.78rem', cursor: 'pointer', textDecoration: 'underline' }}
            >
              Lupa / Ingin Ganti Password via Email OTP?
            </button>
          </div>
        </div>
      </div>

      {/* Modal 2-Step OTP Reset Password */}
      <ResetSecurityModal 
        isOpen={isResetOpen}
        targetMode="PASSWORD"
        onClose={() => setIsResetOpen(false)}
        onSuccess={() => {
          // Verifikasi OTP sudah membuat sesi login, dan password baru sudah
          // tersimpan di Supabase Auth → langsung buka dasbor.
          setPassword('');
          setErrorMsg('');
          setIsResetOpen(false);
          if (onUnlock) onUnlock();
        }}
      />
    </>
  );
}
