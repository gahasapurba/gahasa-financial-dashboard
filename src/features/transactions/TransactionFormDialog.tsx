import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { CheckCircle2, Plus } from 'lucide-react';
import { localDateString } from '../../lib/dates';
import type { Category, Transaction, TransactionInput } from '../../types/models';
import { Alert, Button, Dialog, Field, Segmented } from '../../ui';
import { CategoryIcon, categoryInfo, dayLabel, daySpendingTitle, EXPENSE_GROUPS, Money, timeLabel } from '../common';

interface Props {
  open: boolean;
  onClose: () => void;
  initialData: Transaction | null;
  categories: Category[];
  transactions: Transaction[];
  onAdd: (tx: TransactionInput) => Promise<Transaction>;
  onUpdate: (id: string, fields: Partial<TransactionInput>) => Promise<Transaction>;
}

const ACCOUNTS = ['Bank Mandiri', 'Bank Jago', 'Tunai / Cash'] as const;
const DEFAULT_CATEGORY = EXPENSE_GROUPS.find(g => g.key === 'daily_needs_budget')!.match;

function timeOf(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Catat / ubah satu pengeluaran. Setelah tersimpan menampilkan rekap pengeluaran pada tanggal tersebut. */
export default function TransactionFormDialog({ open, onClose, initialData, categories, transactions, onAdd, onUpdate }: Props) {
  const isEdit = !!initialData;
  const today = localDateString();
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const [account, setAccount] = useState<string>('Bank Mandiri');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState<{ tx: Transaction; isEdit: boolean } | null>(null);

  const reset = (tx: Transaction | null) => {
    setDate(tx?.date || localDateString());
    setTime(tx ? timeOf(tx.created_at) : '');
    setDescription(tx?.description || '');
    setAmount(tx ? String(Math.round(Number(tx.amount))) : '');
    setCategory(tx?.category || (categories.some(c => c.name === DEFAULT_CATEGORY) ? DEFAULT_CATEGORY : categories[0]?.name || DEFAULT_CATEGORY));
    setAccount(tx?.account || 'Bank Mandiri');
    setError('');
    setTouched(false);
    setSaved(null);
  };

  useEffect(() => { if (open) reset(initialData); }, [open, initialData]); // eslint-disable-line react-hooks/exhaustive-deps

  const descError = touched && !description.trim() ? 'Deskripsi wajib diisi.' : '';
  const amountError = touched && !(Number(amount) > 0) ? 'Nominal harus lebih dari 0.' : '';

  const submit = async () => {
    setTouched(true);
    if (!description.trim() || !(Number(amount) > 0)) return;

    // Waktu pencatatan: jam pilihan; tanggal lampau tanpa jam → 12.00; hari ini → sekarang.
    let created_at: string | undefined;
    if (time) {
      const [h, m] = time.split(':');
      const d = new Date(date);
      d.setHours(Number(h), Number(m), 0, 0);
      created_at = d.toISOString();
    } else if (date !== today) {
      const d = new Date(date);
      d.setHours(12, 0, 0, 0);
      created_at = d.toISOString();
    } else if (!isEdit) {
      created_at = new Date().toISOString();
    }
    const payload: TransactionInput = {
      date, description: description.trim(), category, amount: Number(amount), account,
      ...(created_at ? { created_at } : {}),
    };

    setSaving(true);
    setError('');
    try {
      const result = isEdit && initialData ? await onUpdate(initialData.id, payload) : await onAdd(payload);
      if (!isEdit) {
        try { confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 }, zIndex: 9999 }); } catch { /* opsional */ }
      }
      setSaved({ tx: { ...(initialData || {}), ...payload, ...result } as Transaction, isEdit });
    } catch (err) {
      // Form tetap terisi agar bisa dicoba lagi.
      setError((err as Error)?.message || 'Gagal menyimpan transaksi.');
    } finally {
      setSaving(false);
    }
  };

  // Rekap hari transaksi tersimpan (data terbaru dari cache + baris hasil simpan).
  const day = useMemo(() => {
    if (!saved) return { list: [] as Transaction[], total: 0 };
    const map = new Map<string, Transaction>();
    transactions.filter(t => t.date === saved.tx.date).forEach(t => map.set(t.id, t));
    map.set(saved.tx.id, saved.tx);
    const list = [...map.values()].filter(t => t.date === saved.tx.date)
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    return { list, total: list.reduce((a, t) => a + Number(t.amount || 0), 0) };
  }, [saved, transactions]);

  if (saved) {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        size="md"
        title={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={20} color="var(--accent)" aria-hidden="true" />{saved.isEdit ? 'Perubahan tersimpan' : 'Pengeluaran tersimpan'}</span>}
        description={`Tersimpan di database · ${dayLabel(saved.tx.date, today)}`}
        footer={<>
          {!saved.isEdit && <Button icon={<Plus size={15} />} onClick={() => reset(null)}>Catat lagi</Button>}
          <Button variant="primary" onClick={onClose}>Selesai</Button>
        </>}
      >
        <div className="gf-pocket" style={{ background: 'var(--accent-soft)', borderColor: 'var(--hero-line)' }}>
          <div className="gf-tx" style={{ borderTop: 0, padding: 0 }}>
            <CategoryIcon category={saved.tx.category} />
            <div style={{ minWidth: 0 }}>
              <div className="gf-tx-desc">{saved.tx.description}</div>
              <div className="gf-tx-meta">{categoryInfo(saved.tx.category).label} · {saved.tx.account}</div>
            </div>
            <span />
            <div className="gf-tx-right"><div className="gf-tx-amount"><Money value={saved.tx.amount} signed="-" /></div></div>
          </div>
        </div>
        <div className="gf-day" style={{ paddingTop: 18 }}><span>{daySpendingTitle(saved.tx.date, today)} ({day.list.length})</span><span className="gf-day-total">Total <Money value={day.total} /></span></div>
        <ul className="gf-day-list" style={{ maxHeight: 240 }}>
          {day.list.map(t => (
            <li key={t.id} className="gf-asset-row" style={{ gridTemplateColumns: 'minmax(0,1fr) auto', background: t.id === saved.tx.id ? 'var(--subtle)' : undefined }}>
              <div style={{ minWidth: 0 }}>
                <div className="gf-tx-desc" style={{ fontSize: 13 }}>{t.description}</div>
                <div className="gf-tx-meta">{timeLabel(t.created_at) || '—'} · {t.account || 'Bank Jago'}</div>
              </div>
              <div className="gf-tx-amount" style={{ fontSize: 13 }}><Money value={t.amount} signed="-" /></div>
            </li>
          ))}
        </ul>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!saving}
      size="md"
      title={isEdit ? 'Ubah transaksi' : 'Catat pengeluaran'}
      initialFocus={isEdit ? undefined : 'input[name="amount"]'}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={saving}>Batal</Button>
        <Button variant="primary" onClick={submit} loading={saving}>{isEdit ? 'Simpan perubahan' : 'Simpan'}</Button>
      </>}
    >
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} style={{ display: 'grid', gap: 14 }} noValidate>
        <Field label="Nominal" error={amountError || undefined}>
          {(fp) => (
            <div className="gf-money">
              <span aria-hidden="true">Rp</span>
              <input {...fp} name="amount" className="gf-input" inputMode="numeric" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} placeholder="0" style={{ fontSize: 20, minHeight: 50 }} />
            </div>
          )}
        </Field>
        <Field label="Deskripsi" error={descError || undefined}>
          <input className="gf-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Misal: Makan siang, Grab ke kantor" maxLength={200} autoComplete="off" />
        </Field>
        <div className="gf-grid-2" style={{ gap: 12 }}>
          <Field label="Tanggal">
            <input type="date" className="gf-input" value={date} max="2035-12-31" onChange={(e) => setDate(e.target.value || today)} />
          </Field>
          <Field label="Jam (opsional)" hint={date === today ? 'Kosong = sekarang' : 'Kosong = 12.00'}>
            <input type="time" className="gf-input" value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <Field label="Kategori">
          <select className="gf-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map(c => <option key={c.id} value={c.name}>{categoryInfo(c.name).label}</option>)}
            {!categories.some(c => c.name === category) && <option value={category}>{categoryInfo(category).label}</option>}
          </select>
        </Field>
        <div className="gf-field">
          <span className="gf-label" id="acc-label">Rekening</span>
          <Segmented label="Rekening" value={account} onChange={setAccount} options={[...ACCOUNTS, ...(ACCOUNTS.includes(account as (typeof ACCOUNTS)[number]) ? [] : [account])].map(a => ({ value: a, label: a }))} />
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
