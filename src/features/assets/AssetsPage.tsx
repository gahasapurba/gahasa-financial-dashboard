import { useEffect, useState } from 'react';
import { Info, Landmark, Pencil, Wallet } from 'lucide-react';
import type { PageProps } from '../../pages/pages';
import type { Asset } from '../../types/models';
import { Alert, Button, Card, CardHead, Chip, Dialog, Field, IconButton } from '../../ui';
import { NetWorthHero } from '../dashboard/Summary';
import { Money } from '../common';

const DATE_FMT = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

/** Aset & Pensiun: net worth, tabungan per tahun, kantong likuid, aset non-likuid. */
export default function AssetsPage(p: PageProps) {
  const { view, period } = p;
  const [editing, setEditing] = useState<Asset | null>(null);
  const years = Object.entries(view.liquidData.pastSavingsByYear).sort(([a], [b]) => a.localeCompare(b));
  const nonLiquidTotal = view.nonLiquidAssets.reduce((a, x) => a + Number(x.balance || 0), 0);

  return (
    <>
      <h1 className="gf-sr">Aset & Pensiun</h1>
      <NetWorthHero view={view} />

      <Card className="gf-section" aria-labelledby="yearly-title">
        <CardHead titleId="yearly-title" eyebrow="Akumulasi" title="Tabungan & investasi per tahun" />
        <div className="gf-grid-3" style={{ marginTop: 16 }}>
          {years.map(([y, v]) => (
            <div className="gf-pocket" key={y}>
              <div className="gf-pocket-name">Tahun {y} <Chip>Tetap</Chip></div>
              <div className="gf-pocket-value"><Money value={v} /></div>
            </div>
          ))}
          <div className="gf-pocket" style={{ borderColor: 'var(--hero-line)', background: 'var(--accent-soft)' }}>
            <div className="gf-pocket-name" style={{ color: 'var(--accent-ink)' }}>Tahun berjalan <Chip tone="accent">Dari budget</Chip></div>
            <div className="gf-pocket-value"><Money value={view.liquidData.currentYearSavingsTotal} /></div>
          </div>
        </div>
      </Card>

      <div className="gf-grid-2 gf-section">
        <Card aria-labelledby="liquid-title">
          <CardHead titleId="liquid-title" eyebrow="Likuid · Bank Jago" title={<><Wallet size={18} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} />Kantong tabungan</>} />
          <Alert tone="info">Saldo kantong dihitung otomatis: saldo awal + alokasi 35% setiap bulan {period.year}.</Alert>
          <ul style={{ listStyle: 'none', marginTop: 8 }}>
            {view.liquidData.pockets.map(x => (
              <li key={x.name} className="gf-asset-row">
                <span className="gf-dot" style={{ background: x.color, borderRadius: '50%' }} aria-hidden="true" />
                <div style={{ minWidth: 0 }}>
                  <div className="gf-tx-desc">{x.name}</div>
                  <div className="gf-tx-meta">{x.notes} · {x.ratio}</div>
                </div>
                <div className="gf-tx-amount"><Money value={x.balance} /></div>
              </li>
            ))}
          </ul>
        </Card>

        <Card aria-labelledby="nonliquid-title">
          <CardHead titleId="nonliquid-title" eyebrow="Non-likuid · manual" title={<><Landmark size={18} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} />Pensiun & asuransi · <Money value={nonLiquidTotal} /></>} />
          <p className="gf-hint" style={{ marginTop: 6 }}><Info size={12} aria-hidden="true" style={{ verticalAlign: -1 }} /> Perbarui saldo setiap kali ada laporan baru (premi, JHT, JP, dana pensiun).</p>
          <ul style={{ listStyle: 'none', marginTop: 8 }}>
            {view.nonLiquidAssets.map(a => (
              <li key={a.id} className="gf-asset-row">
                <span className="gf-dot" style={{ background: 'var(--info-ink)', borderRadius: '50%' }} aria-hidden="true" />
                <div style={{ minWidth: 0 }}>
                  <div className="gf-tx-desc">{a.name.replace(/^Saldo /, '')}</div>
                  <div className="gf-tx-meta">
                    {a.last_updated ? `Diperbarui ${DATE_FMT.format(new Date(a.last_updated))}` : 'Belum pernah diperbarui'}
                    {a.notes ? ` · ${a.notes}` : ''}
                  </div>
                </div>
                <div className="gf-tx-right">
                  <div className="gf-tx-amount"><Money value={a.balance} /></div>
                  <IconButton size="sm" label={`Ubah saldo ${a.name}`} icon={<Pencil size={14} />} onClick={() => p.requirePin(() => setEditing(a))} />
                </div>
              </li>
            ))}
            {view.nonLiquidAssets.length === 0 && <li className="gf-empty">Belum ada aset non-likuid.</li>}
          </ul>
        </Card>
      </div>

      <AssetDialog asset={editing} onClose={() => setEditing(null)} onSave={p.onUpdateAsset} />
    </>
  );
}

function AssetDialog({ asset, onClose, onSave }: { asset: Asset | null; onClose: () => void; onSave: (name: string, balance: number, notes: string | null) => Promise<void> }) {
  const [balance, setBalance] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!asset) return;
    setBalance(String(Math.round(Number(asset.balance || 0))));
    setNotes(asset.notes || '');
    setError('');
  }, [asset]);

  const save = async () => {
    if (!asset) return;
    const v = Number(balance);
    if (balance === '' || !Number.isFinite(v) || v < 0) { setError('Saldo harus angka ≥ 0.'); return; }
    setSaving(true);
    try {
      await onSave(asset.name, v, notes.trim() || null);
      onClose();
    } catch (err) {
      setError((err as Error)?.message || 'Gagal menyimpan aset.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={!!asset}
      onClose={onClose}
      dismissible={!saving}
      size="sm"
      title={asset ? `Ubah saldo ${asset.name.replace(/^Saldo /, '')}` : ''}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={saving}>Batal</Button>
        <Button variant="primary" onClick={save} loading={saving}>Simpan</Button>
      </>}
    >
      <form onSubmit={(e) => { e.preventDefault(); save(); }} style={{ display: 'grid', gap: 14 }}>
        <Field label="Saldo terbaru" error={error || undefined}>
          {(fp) => <div className="gf-money"><span aria-hidden="true">Rp</span><input {...fp} className="gf-input" inputMode="numeric" value={balance} onChange={(e) => setBalance(e.target.value.replace(/\D/g, ''))} /></div>}
        </Field>
        <Field label="Keterangan (opsional)" hint="Misal: sumber atau tanggal laporan">
          <input className="gf-input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
