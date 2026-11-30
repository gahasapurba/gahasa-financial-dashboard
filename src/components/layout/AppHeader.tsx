import { Eye, EyeOff, Lock, Plus, Sparkles } from 'lucide-react';
import { usePrivacy } from '../../app/PrivacyContext';
import { MONTH_NAMES } from '../../lib/dataStore';
import { YEAR_OPTIONS, type Period } from '../../lib/period';

interface AppHeaderProps {
  period: Period;
  onPeriodChange: (period: Period) => void;
  isConnected: boolean;
  onLock: () => void;
  onOpenDb: () => void;
  onOpenAiChat: () => void;
  onOpenAdd: () => void;
}

export default function AppHeader({ period, onPeriodChange, isConnected: supabaseConnected, onLock, onOpenDb, onOpenAiChat, onOpenAdd }: AppHeaderProps) {
  const privacy = usePrivacy();
  return (
    <header className="glass-header" style={{ position: 'sticky', top: 0, zIndex: 100 }}>
      <div className="container header-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
        
        {/* Logo & Brand (Baris 1 di mobile) */}
        <div className="header-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div className="header-logo" style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #10b981 0%, #3b82f6 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.35)', flexShrink: 0 }}>
            <Sparkles size={20} color="#fff" />
          </div>
          <div className="header-brand-text" style={{ flex: 1 }}>
            <h1 style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)', lineHeight: 1.2, margin: 0 }}>
              Gahasa Purba
            </h1>
            <div className="header-subtext" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Financial Management System
            </div>
          </div>

          {/* Quick Privacy Toggle & Lock Screen */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: 'auto' }}>
            <button
              onClick={privacy.toggle}
              className="btn btn-secondary"
              style={{ 
                padding: '0.4rem 0.55rem', 
                fontSize: '0.75rem', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.3rem',
                color: privacy.hideValues ? '#f59e0b' : '#34d399',
                borderColor: privacy.hideValues ? 'rgba(245, 158, 11, 0.4)' : 'rgba(16, 185, 129, 0.4)',
                background: privacy.hideValues ? 'rgba(245, 158, 11, 0.1)' : 'rgba(16, 185, 129, 0.1)'
              }}
              title={privacy.hideValues ? 'Buka Nominal (Perlu PIN)' : 'Sembunyikan Nominal (Hide Mode)'}
            >
              {privacy.hideValues ? <EyeOff size={15} /> : <Eye size={15} />}
              <span className="privacy-btn-text" style={{ fontSize: '0.72rem' }}>
                {privacy.hideValues ? 'Privat (Hide)' : 'Terbuka (View)'}
              </span>
            </button>

            <button
              onClick={onLock}
              className="btn btn-secondary"
              style={{ 
                padding: '0.4rem 0.55rem', 
                fontSize: '0.75rem', 
                color: 'var(--text-muted)',
                borderColor: 'var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem'
              }}
              title="Kunci Layar (Password / PIN)"
            >
              <Lock size={14} />
              <span className="lock-btn-text" style={{ fontSize: '0.72rem' }}>Kunci</span>
            </button>
          </div>
        </div>

        {/* Month Selector & Action Buttons */}
        <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
          
          {/* Year Dropdown */}
          <select 
            value={period.year}
            onChange={(e) => onPeriodChange({ ...period, year: Number(e.target.value) })}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              color: '#10b981',
              padding: '0.45rem 0.6rem',
              fontSize: '0.8rem',
              fontWeight: 700,
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            {YEAR_OPTIONS.map(y => (
              <option key={y} value={y} style={{ background: '#0f172a', color: '#fff' }}>
                {y}
              </option>
            ))}
          </select>

          {/* Month Dropdown */}
          <select 
            value={period.month}
            onChange={(e) => onPeriodChange({ ...period, month: Number(e.target.value) })}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)',
              padding: '0.45rem 0.65rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx + 1} style={{ background: '#0f172a' }}>
                {m}
              </option>
            ))}
          </select>

          {/* Supabase Status Button (Teks disederhanakan di mobile via CSS) */}
          <button 
            onClick={onOpenDb}
            className="btn btn-secondary header-supabase-btn"
            style={{ 
              padding: '0.45rem 0.65rem', 
              fontSize: '0.75rem',
              border: `1px solid ${supabaseConnected ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
            }}
          >
            <div style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: supabaseConnected ? '#10b981' : '#f59e0b', flexShrink: 0 }} />
            <span className="desktop-db-text">{supabaseConnected ? 'Supabase Online' : 'Cloud Setup'}</span>
            <span className="mobile-db-text">Sync</span>
          </button>

          {/* Gemini AI Quick Chat / Sync Button */}
          <button 
            onClick={onOpenAiChat}
            className="btn btn-secondary"
            style={{ 
              padding: '0.45rem 0.75rem', 
              fontSize: '0.78rem', 
              flexShrink: 0,
              background: 'rgba(139, 92, 246, 0.15)',
              border: '1px solid rgba(139, 92, 246, 0.4)',
              color: '#c4b5fd',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
            title="Input Pengeluaran lewat Chat Gemini"
          >
            <Sparkles size={14} color="#a78bfa" />
            <span>AI Chat</span>
          </button>

          {/* Quick Add Button */}
          <button 
            onClick={onOpenAdd}
            className="btn btn-primary"
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', flexShrink: 0 }}
          >
            <Plus size={15} />
            <span>Catat</span>
          </button>
        </div>

      </div>
    </header>
  );
}
