import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { unlockPrivacy, verifyPrivacyPin } from '../../lib/securityService';
import { Alert, Button, Dialog, Field } from '../../ui';
import RecoveryDialog from './RecoveryDialog';

/** Minta PIN 6 digit untuk menampilkan nominal / menjalankan aksi sensitif. */
export default function PinDialog({ open, onClose, onSuccess }: { open: boolean; onClose: () => void; onSuccess: () => void }) {
  const [pin, setPin] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recovery, setRecovery] = useState(false);

  useEffect(() => { if (open) { setPin(''); setError(''); setShow(false); } }, [open]);

  const submit = async () => {
    if (pin.length !== 6) { setError('PIN terdiri dari 6 digit.'); return; }
    setBusy(true); setError('');
    try {
      if (await verifyPrivacyPin(pin)) {
        unlockPrivacy();
        onSuccess();
        onClose();
      } else {
        setError('PIN salah. Coba lagi.');
        setPin('');
      }
    } catch (err) {
      setError((err as Error)?.message || 'Gagal memeriksa PIN.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog
        open={open && !recovery}
        onClose={onClose}
        dismissible={!busy}
        size="sm"
        title="Masukkan PIN"
        description="PIN 6 digit untuk menampilkan nominal dan mengubah data."
        footer={<>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Batal</Button>
          <Button variant="primary" onClick={submit} loading={busy}>Buka</Button>
        </>}
      >
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} style={{ display: 'grid', gap: 12 }}>
          <Field label="PIN">
            {(fp) => (
              <div style={{ position: 'relative' }}>
                <input {...fp} className="gf-input gf-pin" type={show ? 'text' : 'password'} inputMode="numeric" autoComplete="off" maxLength={6} autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} />
                <button type="button" className="gf-btn gf-btn--ghost gf-iconbtn gf-btn--sm" style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }} onClick={() => setShow(s => !s)} aria-label={show ? 'Sembunyikan PIN' : 'Tampilkan PIN'} aria-pressed={show}>
                  {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            )}
          </Field>
          {error && <Alert tone="danger">{error}</Alert>}
          <button type="button" className="gf-link" style={{ justifySelf: 'center' }} onClick={() => setRecovery(true)}>Lupa PIN?</button>
          <button type="submit" hidden />
        </form>
      </Dialog>
      <RecoveryDialog open={recovery} mode="PIN" onClose={() => setRecovery(false)} />
    </>
  );
}
