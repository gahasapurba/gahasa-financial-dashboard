import React, { useState } from 'react';
import { Database, CheckCircle2, AlertCircle, Copy, ExternalLink, RefreshCw } from 'lucide-react';
import { testSupabaseConnection } from '../lib/dataStore';

export default function SupabaseModal({ isOpen, onClose, isConnected, onCheckAgain, transactionCount = 0 }) {
  if (!isOpen) return null;

  const [checking, setChecking] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const handleRefresh = async () => {
    setChecking(true);
    setFeedbackMsg('');
    try {
      await onCheckAgain();
      setFeedbackMsg('Koneksi berhasil diperbarui & data tersinkronisasi!');
    } catch (err) {
      setFeedbackMsg('Gagal memeriksa koneksi.');
    } finally {
      setChecking(false);
      setTimeout(() => setFeedbackMsg(''), 3000);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '580px', padding: '1.75rem', background: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255, 255, 255, 0.12)' }}>
        
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Database size={20} style={{ color: '#3b82f6' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Status Integrasi Database Cloud Supabase
            </h3>
          </div>
          <button onClick={onClose} className="btn btn-secondary" style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}>
            Tutup
          </button>
        </div>

        {/* Status card */}
        <div style={{ 
          padding: '1rem', 
          borderRadius: 'var(--radius-md)', 
          background: isConnected ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)', 
          border: `1px solid ${isConnected ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.25)'}`,
          marginBottom: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
            {isConnected ? (
              <CheckCircle2 size={26} style={{ color: '#10b981', flexShrink: 0 }} />
            ) : (
              <AlertCircle size={26} style={{ color: '#f59e0b', flexShrink: 0 }} />
            )}
            <div>
              <div style={{ fontWeight: 700, color: isConnected ? '#34d399' : '#fbbf24', fontSize: '0.95rem' }}>
                {isConnected ? 'Supabase PostgreSQL Terhubung & Aktif' : 'Menjalankan Mode Offline / Local Cache'}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                {isConnected 
                  ? `Saat ini terdapat ${transactionCount.toLocaleString('id-ID')} transaksi riil yang tersimpan dan tersinkronisasi di server PostgreSQL Supabase.` 
                  : 'Web tetap berjalan lancar menggunakan data transaksi lokal.'}
              </div>
            </div>
          </div>

          <button 
            className="btn btn-secondary" 
            onClick={handleRefresh}
            disabled={checking}
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}
          >
            <RefreshCw size={14} className={checking ? 'animate-spin' : ''} />
            <span>{checking ? 'Memeriksa...' : 'Tes Koneksi'}</span>
          </button>
        </div>

        {/* Feedback Alert bila tombol Tes Koneksi ditekan */}
        {feedbackMsg && (
          <div style={{
            padding: '0.6rem 0.85rem',
            borderRadius: '6px',
            background: 'rgba(16, 185, 129, 0.15)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: '#34d399',
            fontSize: '0.8rem',
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem'
          }}>
            <CheckCircle2 size={15} />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {/* Penjelasan Supabase Cloud */}
        <div style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', background: 'rgba(255, 255, 255, 0.02)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', marginBottom: '1.25rem' }}>
          <p style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
            💡 Apa itu fitur ini?
          </p>
          <p style={{ lineHeight: 1.5, margin: 0 }}>
            Tombol <strong>Tes Koneksi</strong> bertugas melakukan ping ulang ke server Supabase Anda dan merefresh seluruh data transaksi, anggaran, dan aset ke tampilan aplikasi.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <a 
            href="https://supabase.com/dashboard/project/grxqecmplrbgjhhxzmaz/editor"
            target="_blank" 
            rel="noreferrer"
            className="btn btn-secondary"
            style={{ flex: 1, textDecoration: 'none', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
          >
            <ExternalLink size={14} />
            <span>Buka Supabase Table Editor</span>
          </a>
        </div>

      </div>
    </div>
  );
}
