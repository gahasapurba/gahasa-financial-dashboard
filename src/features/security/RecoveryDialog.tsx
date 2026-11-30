import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { getLastEmail, MIN_PASSWORD_LENGTH, sendOtpToEmail, setNewPassword, setNewPin, verifyEmailOtp } from '../../lib/securityService';
import { Alert, Button, Dialog, Field } from '../../ui';

type Mode = 'PASSWORD' | 'PIN';
type Step = 'email' | 'otp' | 'secret' | 'done';

interface Props { open: boolean; mode: Mode; onClose: () => void; onSuccess?: () => void }

/**
 * Pemulihan lewat kode OTP email (Supabase Auth):
 * email → kode OTP (otomatis login) → password/PIN baru → selesai.
 */
export default function RecoveryDialog({ open, mode, onClose, onSuccess }: Props) {
  const isPassword = mode === 'PASSWORD';
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [secret, setSecret] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep('email'); setEmail(getLastEmail()); setOtp(''); setSecret(''); setConfirm(''); setError(''); setInfo(''); setShow(false);
  }, [open]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(''); setInfo('');
    try { await fn(); } catch (e) { setError((e as Error)?.message || 'Terjadi kesalahan.'); } finally { setBusy(false); }
  };

  const sendCode = () => run(async () => {
    const res = await sendOtpToEmail(email);
    if (!res.success) { setError(res.error || 'Gagal mengirim kode.'); return; }
    setStep('otp');
    setCooldown(45);
    setInfo('Jika email terdaftar, kode verifikasi sudah dikirim. Periksa juga folder spam.');
  });

  const verify = () => run(async () => {
    const res = await verifyEmailOtp(email, otp);
    if (!res.success) { setError(res.error || 'Kode tidak valid.'); return; }
    setStep('secret');
  });

  const save = () => run(async () => {
    if (isPassword && secret.length < MIN_PASSWORD_LENGTH) { setError(`Password minimal ${MIN_PASSWORD_LENGTH} karakter.`); return; }
    if (!isPassword && !/^\d{6}$/.test(secret)) { setError('PIN harus 6 digit angka.'); return; }
    if (secret !== confirm) { setError('Konfirmasi tidak sama.'); return; }
    const res = isPassword ? await setNewPassword(secret) : await setNewPin(secret);
    if (!res.success) { setError(res.error || 'Gagal menyimpan.'); return; }
    setStep('done');
  });

  const finish = () => { onSuccess?.(); onClose(); };
  const what = isPassword ? 'password' : 'PIN';
  const steps: Step[] = ['email', 'otp', 'secret'];
  const stepNo = steps.indexOf(step) + 1;

  const secretInput = (value: string, set: (v: string) => void, label: string, auto: string) => (
    <Field label={label}>
      {(fp) => (
        <div style={{ position: 'relative' }}>
          <input
            {...fp}
            className="gf-input"
            type={show ? 'text' : 'password'}
            inputMode={isPassword ? undefined : 'numeric'}
            autoComplete={auto}
            maxLength={isPassword ? 128 : 6}
            value={value}
            onChange={(e) => set(isPassword ? e.target.value : e.target.value.replace(/\D/g, '').slice(0, 6))}
            style={{ paddingRight: 44, letterSpacing: isPassword ? undefined : '0.3em' }}
          />
          <button type="button" className="gf-btn gf-btn--ghost gf-iconbtn gf-btn--sm" style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }} onClick={() => setShow(s => !s)} aria-label={show ? `Sembunyikan ${what}` : `Tampilkan ${what}`} aria-pressed={show}>
            {show ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      )}
    </Field>
  );

  const footer = step === 'email' ? <>
    <Button variant="ghost" onClick={onClose} disabled={busy}>Batal</Button>
    <Button variant="primary" onClick={sendCode} loading={busy} disabled={!email.trim()}>Kirim kode</Button>
  </> : step === 'otp' ? <>
    <Button variant="ghost" onClick={() => setStep('email')} disabled={busy}>Kembali</Button>
    <Button variant="primary" onClick={verify} loading={busy} disabled={otp.trim().length < 6}>Verifikasi</Button>
  </> : step === 'secret' ? <>
    <Button variant="primary" onClick={save} loading={busy}>Simpan {what} baru</Button>
  </> : <Button variant="primary" onClick={finish}>Selesai</Button>;

  return (
    <Dialog
      open={open}
      onClose={step === 'done' ? finish : onClose}
      dismissible={!busy}
      size="sm"
      title={step === 'done' ? `${isPassword ? 'Password' : 'PIN'} diperbarui` : `${isPassword ? 'Lupa password' : 'Lupa PIN'}`}
      description={step === 'done' ? undefined : `Langkah ${stepNo} dari 3 · verifikasi lewat kode email`}
      footer={footer}
    >
      <form onSubmit={(e) => { e.preventDefault(); if (step === 'email') sendCode(); else if (step === 'otp') verify(); else if (step === 'secret') save(); }} style={{ display: 'grid', gap: 14 }}>
        {step === 'email' && (
          <Field label="Email akun" hint="Kode verifikasi dikirim ke email ini.">
            <input className="gf-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
        )}
        {step === 'otp' && (
          <>
            <Field label="Kode verifikasi" hint={`Dikirim ke ${email}`}>
              <input className="gf-input" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\s+/g, ''))} style={{ fontFamily: 'var(--font-mono)', fontSize: 22, letterSpacing: '0.25em', textAlign: 'center' }} />
            </Field>
            <button type="button" className="gf-btn gf-btn--ghost gf-btn--sm" disabled={cooldown > 0 || busy} onClick={sendCode} style={{ justifySelf: 'center' }}>
              {cooldown > 0 ? `Kirim ulang dalam ${cooldown} dtk` : 'Kirim ulang kode'}
            </button>
          </>
        )}
        {step === 'secret' && (
          <>
            <Alert tone="success">Email terverifikasi. Buat {what} baru{isPassword ? ` (minimal ${MIN_PASSWORD_LENGTH} karakter)` : ' (6 digit angka)'}.</Alert>
            {secretInput(secret, setSecret, `${isPassword ? 'Password' : 'PIN'} baru`, isPassword ? 'new-password' : 'off')}
            {secretInput(confirm, setConfirm, `Ulangi ${what} baru`, isPassword ? 'new-password' : 'off')}
          </>
        )}
        {step === 'done' && (
          <div className="gf-empty" style={{ padding: '12px 0' }}>
            <CheckCircle2 size={40} color="var(--accent)" aria-hidden="true" />
            <strong style={{ marginTop: 8 }}>{isPassword ? 'Password baru tersimpan dan Anda sudah masuk.' : 'PIN baru tersimpan.'}</strong>
          </div>
        )}
        {info && <Alert tone="info">{info}</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
