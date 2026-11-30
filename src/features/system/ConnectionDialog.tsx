import { useState } from 'react';
import { CheckCircle2, RefreshCw, WifiOff } from 'lucide-react';
import { Alert, Button, Dialog } from '../../ui';

/** Status koneksi database + tombol muat ulang semua data. */
export default function ConnectionDialog({ open, onClose, isConnected, transactionCount, onRefresh }: {
  open: boolean; onClose: () => void; isConnected: boolean; transactionCount: number; onRefresh: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const refresh = async () => {
    setBusy(true); setMsg('');
    try { await onRefresh(); setMsg('Data dimuat ulang dari database.'); } catch { setMsg('Gagal memuat ulang.'); } finally { setBusy(false); }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="sm"
      title="Koneksi database"
      footer={<>
        <Button variant="ghost" onClick={onClose}>Tutup</Button>
        <Button variant="primary" icon={<RefreshCw size={15} />} onClick={refresh} loading={busy}>Muat ulang data</Button>
      </>}
    >
      <div style={{ display: 'grid', gap: 12 }}>
        {isConnected ? (
          <Alert tone="success"><strong>Tersambung ke Supabase.</strong> {transactionCount.toLocaleString('id-ID')} transaksi tersimpan dan dimuat.</Alert>
        ) : (
          <Alert tone="danger"><strong>Tidak tersambung.</strong> Data tidak dapat dimuat atau disimpan. Periksa koneksi internet lalu muat ulang.</Alert>
        )}
        <p className="gf-hint" style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
          {isConnected ? <CheckCircle2 size={14} aria-hidden="true" /> : <WifiOff size={14} aria-hidden="true" />}
          Semua perubahan langsung disimpan ke database. Jika penyimpanan gagal, akan muncul pesan — data tidak lagi hanya tersimpan di browser.
        </p>
        {msg && <p role="status" className="gf-hint">{msg}</p>}
      </div>
    </Dialog>
  );
}
