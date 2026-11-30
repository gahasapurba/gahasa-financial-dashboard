import { useEffect, useState } from 'react';
import { Pause, Pencil, Play, Plus, Repeat, Trash2 } from 'lucide-react';
import { useToast } from '../../app/ToastContext';
import { localDateString } from '../../lib/dates';
import { useGenerateRecurring, useRecurringMutations } from '../../lib/queries';
import type { Category, RecurringInput, RecurringRule } from '../../types/models';
import { Alert, Button, Card, CardHead, Chip, Dialog, EmptyState, Field, IconButton, Segmented } from '../../ui';
import { CategoryIcon, categoryInfo, EXPENSE_GROUPS, Money, MONTHS_ID } from '../common';

const ACCOUNTS = ['Bank Mandiri', 'Bank Jago', 'Tunai / Cash'];
const monthOf = (d: string | null) => (d ? d.slice(0, 7) : '');
const monthLabel = (d: string | null) => (d ? `${MONTHS_ID[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : '');

/** Daftar & pengelolaan pengeluaran berulang (langganan, cicilan, iuran). */
export default function RecurringCard({ rules, categories, requirePin }: { rules: RecurringRule[]; categories: Category[]; requirePin: (a: () => void) => void }) {
  const m = useRecurringMutations();
  const gen = useGenerateRecurring();
  const notify = useToast();
  const [editing, setEditing] = useState<RecurringRule | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<RecurringRule | null>(null);
  const [busy, setBusy] = useState(false);
  const monthlyTotal = rules.filter(r => r.is_active).reduce((a, r) => a + Number(r.amount), 0);

  const generateNow = async () => {
    const n = await gen.mutateAsync(localDateString());
    if (n > 0) notify(`${n} transaksi berulang dicatat otomatis.`, 'success');
  };

  const toggle = async (r: RecurringRule) => {
    try {
      await m.update.mutateAsync({ id: r.id, fields: { is_active: !r.is_active } });
      if (!r.is_active) await generateNow();
      notify(r.is_active ? `"${r.description}" dijeda.` : `"${r.description}" diaktifkan.`, 'success');
    } catch (e) { notify((e as Error).message); }
  };

  const remove = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await m.remove.mutateAsync(toDelete.id);
      notify(`Aturan "${toDelete.description}" dihapus. Transaksi yang sudah tercatat tetap ada.`, 'success');
      setToDelete(null);
    } catch (e) { notify((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Card className="gf-section" aria-labelledby="rec-title">
      <CardHead
        titleId="rec-title"
        eyebrow="Otomatis tiap bulan"
        title={<><Repeat size={18} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} />Pengeluaran berulang · <Money value={monthlyTotal} />/bulan</>}
        actions={<Button size="sm" variant="primary" icon={<Plus size={14} />} onClick={() => requirePin(() => setEditing('new'))}>Tambah</Button>}
      />
      <p className="gf-hint" style={{ marginTop: 6 }}>Langganan, cicilan, atau iuran dicatat otomatis pada tanggalnya setiap kali aplikasi dibuka. Transaksi yang Anda hapus tidak dibuat ulang.</p>
      {rules.length === 0 ? (
        <EmptyState title="Belum ada pengeluaran berulang.">Tambahkan misalnya langganan streaming atau cicilan rumah.</EmptyState>
      ) : (
        <ul style={{ listStyle: 'none', marginTop: 8 }}>
          {rules.map(r => (
            <li key={r.id} className="gf-tx" style={{ opacity: r.is_active ? 1 : 0.6 }}>
              <CategoryIcon category={r.category} />
              <div style={{ minWidth: 0 }}>
                <div className="gf-tx-desc">{r.description} {!r.is_active && <Chip tone="warn" className="gf-chip--keep">Dijeda</Chip>}</div>
                <div className="gf-tx-meta">
                  Tiap tgl {r.day_of_month} · {r.account} · mulai {monthLabel(r.start_month)}{r.end_month ? ` s.d. ${monthLabel(r.end_month)}` : ''}
                  {r.last_generated_month ? ` · terakhir ${monthLabel(r.last_generated_month)}` : ''}
                </div>
              </div>
              <Chip tone={categoryInfo(r.category).tone}>{categoryInfo(r.category).label}</Chip>
              <div className="gf-tx-right">
                <div className="gf-tx-amount"><Money value={r.amount} /></div>
                <div className="gf-tx-actions">
                  <IconButton size="sm" label={r.is_active ? `Jeda ${r.description}` : `Aktifkan ${r.description}`} icon={r.is_active ? <Pause size={14} /> : <Play size={14} />} onClick={() => requirePin(() => toggle(r))} />
                  <IconButton size="sm" label={`Ubah ${r.description}`} icon={<Pencil size={14} />} onClick={() => requirePin(() => setEditing(r))} />
                  <IconButton size="sm" label={`Hapus aturan ${r.description}`} icon={<Trash2 size={14} />} onClick={() => requirePin(() => setToDelete(r))} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <RecurringDialog
        rule={editing}
        categories={categories}
        onClose={() => setEditing(null)}
        onSave={async (input, id) => {
          if (id) await m.update.mutateAsync({ id, fields: input });
          else await m.add.mutateAsync(input);
          await generateNow();
        }}
      />

      <Dialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        dismissible={!busy}
        size="sm"
        title="Hapus aturan berulang?"
        description={toDelete ? `"${toDelete.description}" tidak akan dicatat lagi. Transaksi yang sudah tercatat tetap ada.` : undefined}
        initialFocus="[data-cancel]"
        footer={<>
          <Button variant="ghost" onClick={() => setToDelete(null)} disabled={busy} data-cancel>Batal</Button>
          <Button variant="danger" onClick={remove} loading={busy} icon={<Trash2 size={15} />}>Ya, hapus</Button>
        </>}
      >
        <span className="gf-sr">Konfirmasi hapus</span>
      </Dialog>
    </Card>
  );
}

function RecurringDialog({ rule, categories, onClose, onSave }: {
  rule: RecurringRule | 'new' | null; categories: Category[]; onClose: () => void;
  onSave: (input: RecurringInput, id?: string) => Promise<void>;
}) {
  const open = rule !== null;
  const existing = rule && rule !== 'new' ? rule : null;
  const thisMonth = localDateString().slice(0, 7);
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_GROUPS[1].match);
  const [account, setAccount] = useState('Bank Mandiri');
  const [day, setDay] = useState('1');
  const [start, setStart] = useState(thisMonth);
  const [end, setEnd] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setDesc(existing?.description || '');
    setAmount(existing ? String(Math.round(Number(existing.amount))) : '');
    setCategory(existing?.category || EXPENSE_GROUPS[1].match);
    setAccount(existing?.account || 'Bank Mandiri');
    setDay(String(existing?.day_of_month || new Date().getDate()));
    setStart(monthOf(existing?.start_month || null) || thisMonth);
    setEnd(monthOf(existing?.end_month || null));
    setActive(existing ? existing.is_active : true);
    setError('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    const d = Number(day);
    if (!desc.trim()) { setError('Deskripsi wajib diisi.'); return; }
    if (!(Number(amount) > 0)) { setError('Nominal harus lebih dari 0.'); return; }
    if (!Number.isInteger(d) || d < 1 || d > 31) { setError('Tanggal harus 1–31.'); return; }
    if (!/^\d{4}-\d{2}$/.test(start)) { setError('Bulan mulai wajib diisi.'); return; }
    if (end && end < start) { setError('Bulan berakhir tidak boleh sebelum bulan mulai.'); return; }
    setBusy(true); setError('');
    try {
      await onSave({
        description: desc.trim(), amount: Number(amount), category, account, day_of_month: d,
        start_month: `${start}-01`, end_month: end ? `${end}-01` : null, is_active: active,
      }, existing?.id);
      onClose();
    } catch (e) {
      setError((e as Error)?.message || 'Gagal menyimpan.');
    } finally { setBusy(false); }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!busy}
      size="md"
      title={existing ? 'Ubah pengeluaran berulang' : 'Tambah pengeluaran berulang'}
      description="Dicatat otomatis sebagai transaksi pada tanggalnya setiap bulan."
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={busy}>Batal</Button>
        <Button variant="primary" onClick={submit} loading={busy}>Simpan</Button>
      </>}
    >
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} style={{ display: 'grid', gap: 14 }}>
        <Field label="Deskripsi"><input className="gf-input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Misal: Langganan streaming, Cicilan rumah" maxLength={200} /></Field>
        <div className="gf-grid-2" style={{ gap: 12 }}>
          <Field label="Nominal per bulan">
            {(fp) => <div className="gf-money"><span aria-hidden="true">Rp</span><input {...fp} className="gf-input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} placeholder="0" /></div>}
          </Field>
          <Field label="Tanggal tiap bulan" hint="31 = hari terakhir bulan">
            <input className="gf-input" type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} />
          </Field>
        </div>
        <Field label="Kategori">
          <select className="gf-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map(c => <option key={c.id} value={c.name}>{categoryInfo(c.name).label}</option>)}
            {!categories.some(c => c.name === category) && <option value={category}>{categoryInfo(category).label}</option>}
          </select>
        </Field>
        <div className="gf-field">
          <span className="gf-label">Rekening</span>
          <Segmented label="Rekening" value={account} onChange={setAccount} options={ACCOUNTS.map(a => ({ value: a, label: a }))} />
        </div>
        <div className="gf-grid-2" style={{ gap: 12 }}>
          <Field label="Mulai bulan"><input className="gf-input" type="month" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Berakhir (opsional)" hint="Kosong = tanpa batas"><input className="gf-input" type="month" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></Field>
        </div>
        <label className="gf-check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Aktif</label>
        {!existing && start < thisMonth && <Alert tone="info">Bulan mulai sudah lewat: transaksi bulan-bulan sebelumnya yang sudah jatuh tempo akan ikut dicatat.</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
