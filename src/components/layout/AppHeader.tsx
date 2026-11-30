import { useState } from 'react';
import { Download, Eye, EyeOff, Lock, Monitor, Moon, Plus, Sparkles, Sun } from 'lucide-react';
import { InstallDialog, useInstallable } from '../../features/system/InstallApp';
import { usePrivacy } from '../../app/PrivacyContext';
import { useTheme } from '../../app/ThemeContext';
import { MONTH_NAMES } from '../../lib/dataStore';
import { YEAR_OPTIONS, type Period } from '../../lib/period';
import { THEME_LABEL } from '../../lib/theme';
import { Button, IconButton } from '../../ui';

export const MONTH_LABELS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

interface AppHeaderProps {
  period: Period;
  onPeriodChange: (period: Period) => void;
  isConnected: boolean;
  onLock: () => void;
  onOpenDb: () => void;
  onOpenAiChat: () => void;
  onOpenAdd: () => void;
}

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <span className="gf-brand-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 64 64" width={size * 0.62} height={size * 0.62}>
        <path d="M44 24.5A13 13 0 1 0 45 36H33" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export default function AppHeader({ period, onPeriodChange, isConnected, onLock, onOpenDb, onOpenAiChat, onOpenAdd }: AppHeaderProps) {
  const privacy = usePrivacy();
  const theme = useTheme();
  const installable = useInstallable();
  const [install, setInstall] = useState(false);
  const ThemeIcon = theme.choice === 'system' ? Monitor : theme.choice === 'light' ? Sun : Moon;
  const years: number[] = YEAR_OPTIONS.includes(period.year as (typeof YEAR_OPTIONS)[number]) ? [...YEAR_OPTIONS] : [...YEAR_OPTIONS, period.year].sort();

  return (
    <header className="gf-header">
      <div className="gf-container gf-header-row">
        <div className="gf-brand">
          <BrandMark />
          <div style={{ minWidth: 0 }}>
            <div className="gf-brand-name">Gahasa Purba</div>
            <div className="gf-brand-sub">Keuangan Pribadi</div>
          </div>
        </div>

        <div className="gf-period" role="group" aria-label="Periode">
          <label className="gf-sr" htmlFor="gf-year">Tahun</label>
          <select id="gf-year" className="gf-select gf-select--sm" value={period.year} onChange={(e) => onPeriodChange({ ...period, year: Number(e.target.value) })}>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <label className="gf-sr" htmlFor="gf-month">Bulan</label>
          <select id="gf-month" className="gf-select gf-select--sm" value={period.month} onChange={(e) => onPeriodChange({ ...period, month: Number(e.target.value) })}>
            {MONTH_NAMES.map((m, idx) => <option key={m} value={idx + 1}>{MONTH_LABELS_ID[idx]}</option>)}
          </select>
        </div>

        <div className="gf-spacer" />

        <div className="gf-header-actions">
          <Button
            size="sm"
            variant="ghost"
            onClick={privacy.toggle}
            icon={privacy.hideValues ? <EyeOff size={15} /> : <Eye size={15} />}
            aria-pressed={!privacy.hideValues}
            title={privacy.hideValues ? 'Tampilkan nominal (perlu PIN)' : 'Sembunyikan nominal'}
          >
            <span className="gf-hide-m">{privacy.hideValues ? 'Tersembunyi' : 'Terlihat'}</span>
            <span className="gf-sr">{privacy.hideValues ? ' — tampilkan nominal' : ' — sembunyikan nominal'}</span>
          </Button>
          <IconButton size="sm" label={`${THEME_LABEL[theme.choice]} (klik untuk ganti)`} icon={<ThemeIcon size={15} />} onClick={theme.cycle} />
          <Button size="sm" variant="ghost" className="gf-hide-m" onClick={onOpenDb} title="Status koneksi database">
            <span className="gf-dot" style={{ borderRadius: '50%', width: 8, height: 8, background: isConnected ? 'var(--accent)' : 'var(--warn)' }} aria-hidden="true" />
            {isConnected ? 'Tersambung' : 'Tidak tersambung'}
          </Button>
          {installable.show && <IconButton size="sm" className="gf-hide-m" label="Pasang aplikasi" icon={<Download size={15} />} onClick={() => setInstall(true)} />}
          <IconButton size="sm" label="Kunci aplikasi" icon={<Lock size={15} />} onClick={onLock} />
          <Button size="sm" className="gf-hide-m" onClick={onOpenAiChat} icon={<Sparkles size={15} />}>AI Chat</Button>
          <Button size="sm" variant="primary" className="gf-hide-m" onClick={onOpenAdd} icon={<Plus size={15} />}>Catat</Button>
        </div>
      </div>
      <InstallDialog open={install} onClose={() => setInstall(false)} />
    </header>
  );
}
