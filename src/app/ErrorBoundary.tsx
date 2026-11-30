import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { error: Error | null }

/** Menangkap error render agar pengguna melihat pesan + tombol muat ulang, bukan layar kosong. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Kesalahan tampilan:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
        <div className="glass-panel" style={{ maxWidth: 440, padding: '1.75rem', textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Terjadi kesalahan tampilan</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
            Data Anda tetap aman di database. Muat ulang halaman untuk melanjutkan.
          </p>
          <button className="btn btn-primary" onClick={() => window.location.reload()} style={{ width: '100%' }}>
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }
}
