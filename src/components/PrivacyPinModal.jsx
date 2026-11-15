import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, AlertCircle, Loader2, KeyRound } from 'lucide-react';
import { verifyPrivacyPin, unlockPrivacy } from '../lib/securityService';
import ResetSecurityModal from './ResetSecurityModal';

/**
 * PrivacyPinModal
 * Modal input PIN khusus saat pengguna ingin membuka/melihat (unhide) nominal kekayaan.
 */
export default function PrivacyPinModal({ isOpen, onClose, onSuccess }) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);

  useEffect(() => {
    setPin('');
    setShowPin(false);
    setErrorMsg('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const isValid = await verifyPrivacyPin(pin);
      if (isValid) {
        unlockPrivacy();
        if (onSuccess) onSuccess();
        onClose();
      } else {
        setErrorMsg('PIN salah! Silakan coba lagi.');
        setPin('');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memverifikasi PIN.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="modal-backdrop" style={{ zIndex: 9998, background: 'rgba(9, 13, 22, 0.9)', backdropFilter: 'blur(16px)' }}>
        <div 
          className="glass-panel animate-fade-in" 
          style={{ 
            width: '100%', 
            maxWidth: '380px', 
            padding: '2rem 1.5rem', 
            background: 'rgba(15, 23, 42, 0.98)', 
            border: '1px solid rgba(245, 158, 11, 0.35)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 35px rgba(245, 158, 11, 0.15)',
            textAlign: 'center'
          }}
        >
          {/* Eye Icon */}
          <div style={{
            width: '52px',
            height: '52px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.25) 0%, rgba(234, 88, 12, 0.25) 100%)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.15rem',
            color: '#f59e0b'
          }}>
            <Eye size={26} />
          </div>

          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
            Masukkan PIN Hide & View
          </h3>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
            Ketik PIN 6-digit untuk menampilkan rincian nominal dan total saldo kekayaan Anda.
          </p>

          {errorMsg && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              padding: '0.55rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#ef4444',
              fontSize: '0.78rem',
              marginBottom: '1rem'
            }}>
              <AlertCircle size={14} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ position: 'relative' }}>
              <input 
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoFocus
                required
                maxLength={6}
                placeholder="••••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{
                  width: '100%',
                  padding: '0.8rem 2.85rem 0.8rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(0, 0, 0, 0.45)',
                  border: '1px solid rgba(245, 158, 11, 0.4)',
                  color: '#fbbf24',
                  fontSize: '1.4rem',
                  letterSpacing: '0.3em',
                  textAlign: 'center',
                  outline: 'none',
                  fontWeight: 800
                }}
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '0.25rem'
                }}
                title={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
              >
                {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.2rem' }}>
              <button 
                type="button" 
                onClick={onClose} 
                className="btn btn-secondary"
                style={{ flex: 1, padding: '0.7rem', fontSize: '0.85rem' }}
              >
                Batal
              </button>
              <button 
                type="submit" 
                disabled={loading}
                className="btn btn-primary"
                style={{ flex: 1.5, padding: '0.7rem', fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
              >
                {loading ? <Loader2 size={15} className="animate-spin" /> : null}
                <span>{loading ? 'Memeriksa...' : 'Buka Nominal'}</span>
              </button>
            </div>
          </form>

          {/* Opsi Lupa / Reset PIN via Email OTP */}
          <div style={{ marginTop: '1.15rem', paddingTop: '0.85rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <button
              type="button"
              onClick={() => setIsResetOpen(true)}
              style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '0.75rem', cursor: 'pointer', textDecoration: 'underline' }}
            >
              Lupa / Ingin Ganti PIN via Email OTP?
            </button>
          </div>
        </div>
      </div>

      {/* Modal 2-Step OTP Reset PIN */}
      <ResetSecurityModal 
        isOpen={isResetOpen}
        targetMode="PIN"
        onClose={() => setIsResetOpen(false)}
        onSuccess={() => {
          // Setelah reset PIN berhasil, jangan langsung buka nominal!
          // Biarkan user tetap di PrivacyPinModal dan memasukkan PIN baru yang baru saja dibuat.
          setPin('');
          setErrorMsg('');
          setIsResetOpen(false);
        }}
      />
    </>
  );
}
