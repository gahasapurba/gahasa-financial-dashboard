import { useEffect, useState } from 'react';
import { Share, SquarePlus, Smartphone } from 'lucide-react';
import { canPromptInstall, isIos, isStandalone, onInstallAvailabilityChange, promptInstall } from '../../lib/pwa';
import { Button, Dialog } from '../../ui';

/** Status "bisa dipasang" (prompt Chrome/Android, atau petunjuk iOS). */
export function useInstallable() {
  const [, force] = useState(0);
  useEffect(() => onInstallAvailabilityChange(() => force(n => n + 1)), []);
  const standalone = typeof window !== 'undefined' && isStandalone();
  return { show: !standalone && (canPromptInstall() || isIos()), ios: isIos() && !canPromptInstall() };
}

/** Pasang ke layar utama: prompt bawaan bila ada, selain itu petunjuk Safari (iOS). */
export function InstallDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { ios } = useInstallable();
  useEffect(() => {
    if (open && !ios) { promptInstall().finally(onClose); }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={open && ios} onClose={onClose} size="sm" title="Pasang ke layar utama" description="Buka seperti aplikasi, layar penuh, tanpa bilah alamat." footer={<Button variant="primary" onClick={onClose}>Mengerti</Button>}>
      <ol className="gf-steps" style={{ display: 'grid', gap: 10 }}>
        <li>Buka situs ini di <strong>Safari</strong>.</li>
        <li>Ketuk tombol <strong>Bagikan</strong> <Share size={14} aria-label="ikon bagikan" style={{ verticalAlign: -2 }} /> di bawah layar.</li>
        <li>Pilih <strong>Tambahkan ke Layar Utama</strong> <SquarePlus size={14} aria-label="ikon tambah" style={{ verticalAlign: -2 }} />, lalu <strong>Tambah</strong>.</li>
      </ol>
      <p className="gf-hint" style={{ marginTop: 12, display: 'flex', gap: 6 }}><Smartphone size={14} aria-hidden="true" />Login & PIN tetap diperlukan; data tidak disimpan di perangkat.</p>
    </Dialog>
  );
}
