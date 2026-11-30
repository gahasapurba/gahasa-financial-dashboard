import { useEffect, useState } from 'react';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { getLastEmail, signInWithPassword } from '../../lib/securityService';
import { BrandMark } from '../../components/layout/AppHeader';
import { Alert, Button, Field } from '../../ui';
import RecoveryDialog from './RecoveryDialog';

/** Layar masuk (Supabase Auth). Menutupi seluruh aplikasi sampai sesi terkonfirmasi. */
export default function LockScreen({ open, onUnlock }: { open: boolean; onUnlock: () => void }) {
  const [email, setEmail] = useState(getLastEmail);
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEmail(getLastEmail()); setPassword(''); setError(''); setShow(false);
  }, [open]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await signInWithPassword(email, password);
      if (res.success) { setPassword(''); onUnlock(); }
      else { setError(res.error || 'Login gagal.'); setPassword(''); }
    } catch (err) {
      setError((err as Error)?.message || 'Login gagal.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="gf-lock" role="dialog" aria-modal="true" aria-labelledby="lock-title">
      <div className="gf-lock-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
          <BrandMark size={44} />
          <div>
            <div className="gf-brand-name" style={{ fontSize: 17 }}>Gahasa Finance</div>
            <div className="gf-brand-sub">Keuangan Pribadi</div>
          </div>
        </div>
        <h1 id="lock-title" className="gf-title" style={{ fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}><LockKeyhole size={20} aria-hidden="true" />Masuk</h1>
        <p className="gf-dialog-desc" style={{ marginBottom: 20 }}>Data keuangan hanya bisa dibuka oleh akun pemilik.</p>

        <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
          <Field label="Email">
            <input className="gf-input" type="email" autoComplete="username" required autoFocus={!email} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password">
            {(fp) => (
              <div style={{ position: 'relative' }}>
                <input {...fp} className="gf-input" type={show ? 'text' : 'password'} autoComplete="current-password" required autoFocus={!!email} value={password} onChange={(e) => setPassword(e.target.value)} style={{ paddingRight: 44 }} />
                <button type="button" className="gf-btn gf-btn--ghost gf-iconbtn gf-btn--sm" style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }} onClick={() => setShow(s => !s)} aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={show}>
                  {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            )}
          </Field>
          {error && <Alert tone="danger">{error}</Alert>}
          <Button type="submit" variant="primary" size="lg" block loading={busy}>Masuk</Button>
        </form>
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <button type="button" className="gf-link" onClick={() => setRecovery(true)}>Lupa password?</button>
        </div>
      </div>
      <RecoveryDialog open={recovery} mode="PASSWORD" onClose={() => setRecovery(false)} onSuccess={onUnlock} />
    </div>
  );
}
