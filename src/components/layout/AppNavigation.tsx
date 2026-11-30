import { useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { Database, Download, Plus, Sparkles } from 'lucide-react';
import { InstallDialog, useInstallable } from '../../features/system/InstallApp';
import { TABS } from '../../app/navigation';
import { Dialog } from '../../ui';

/** Tab desktop berbentuk pil. Periode (?tahun=&bulan=) ikut terbawa. */
export function DesktopTabs({ transactionCount }: { transactionCount: number }) {
  const { search } = useLocation();
  return (
    <div className="gf-tabs">
      <nav className="gf-container" aria-label="Halaman">
        {TABS.map(({ id, path, label, Icon }) => (
          <NavLink key={id} to={{ pathname: path, search }} end className="gf-tab">
            <Icon size={16} aria-hidden="true" />
            {label}
            {id === 'TRANSACTIONS' && <span className="gf-count">{transactionCount.toLocaleString('id-ID')}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** Navigasi bawah mengambang + tombol ＋ (ponsel). */
export function MobileNav({ onOpenAdd, onOpenAiChat, onOpenDb }: { onOpenAdd: () => void; onOpenAiChat: () => void; onOpenDb: () => void }) {
  const { search } = useLocation();
  const [sheet, setSheet] = useState(false);
  const [install, setInstall] = useState(false);
  const installable = useInstallable();
  const pick = (fn: () => void) => { setSheet(false); setTimeout(fn, 0); };
  return (
    <>
      <button type="button" className="gf-fab" aria-label="Tambah: catat pengeluaran atau AI Chat" onClick={() => setSheet(true)}>
        <Plus size={28} />
      </button>
      <nav className="gf-bottomnav" aria-label="Halaman">
        {TABS.map(({ id, path, mobileLabel, Icon }) => (
          <NavLink key={id} to={{ pathname: path, search }} end>
            <Icon size={19} aria-hidden="true" />
            <span>{mobileLabel}</span>
          </NavLink>
        ))}
      </nav>
      <Dialog open={sheet} onClose={() => setSheet(false)} title="Tambah" size="sm">
        <div style={{ display: 'grid', gap: 10 }}>
          <button type="button" className="gf-btn gf-btn--primary gf-btn--lg gf-btn--block" onClick={() => pick(onOpenAdd)}>
            <Plus size={18} /> Catat pengeluaran
          </button>
          <button type="button" className="gf-btn gf-btn--lg gf-btn--block" onClick={() => pick(onOpenAiChat)}>
            <Sparkles size={18} /> AI Chat (ketik santai / tempel dari Gemini)
          </button>
          <button type="button" className="gf-btn gf-btn--ghost gf-btn--block" onClick={() => pick(onOpenDb)}>
            <Database size={16} /> Status koneksi database
          </button>
          {installable.show && (
            <button type="button" className="gf-btn gf-btn--ghost gf-btn--block" onClick={() => pick(() => setInstall(true))}>
              <Download size={16} /> Pasang aplikasi ke layar utama
            </button>
          )}
        </div>
      </Dialog>
      <InstallDialog open={install} onClose={() => setInstall(false)} />
    </>
  );
}
