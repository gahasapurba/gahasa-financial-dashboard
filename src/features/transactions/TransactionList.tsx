import { useMemo, useState } from 'react';
import { Pencil, Repeat, Trash2 } from 'lucide-react';
import { useToast } from '../../app/ToastContext';
import { localDateString } from '../../lib/dates';
import type { Transaction } from '../../types/models';
import { Button, Chip, Dialog, EmptyState, IconButton } from '../../ui';
import { CategoryIcon, categoryInfo, dayLabel, Money, timeLabel } from '../common';

interface Props {
  transactions: Transaction[];
  /** Kelompokkan per tanggal (dengan total harian). */
  groupByDay?: boolean;
  pageSize?: number;
  emptyText?: string;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => Promise<void>;
  requirePin: (action: () => void) => void;
}

/** Daftar transaksi (sudah terurut) dengan aksi edit & hapus. */
export default function TransactionList({ transactions, groupByDay = true, pageSize = 20, emptyText = 'Belum ada transaksi.', onEdit, onDelete, requirePin }: Props) {
  const [limit, setLimit] = useState(pageSize);
  const [toDelete, setToDelete] = useState<Transaction | null>(null);
  const today = localDateString();
  const shown = transactions.slice(0, limit);

  const groups = useMemo(() => {
    if (!groupByDay) return [{ date: '', items: shown, total: 0 }];
    const out: { date: string; items: Transaction[]; total: number }[] = [];
    for (const t of shown) {
      const last = out[out.length - 1];
      if (last && last.date === t.date) last.items.push(t);
      else out.push({ date: t.date, items: [t], total: 0 });
    }
    // Total harian dari SEMUA transaksi tanggal itu (bukan hanya yang tampil).
    const totals = new Map<string, number>();
    for (const t of transactions) totals.set(t.date, (totals.get(t.date) || 0) + Number(t.amount || 0));
    out.forEach(g => { g.total = totals.get(g.date) || 0; });
    return out;
  }, [shown, transactions, groupByDay]);

  if (transactions.length === 0) return <EmptyState title={emptyText} />;

  return (
    <div>
      {groups.map(g => (
        <div key={g.date || 'all'} role="group" aria-label={g.date ? dayLabel(g.date, today) : 'Transaksi'}>
          {groupByDay && (
            <div className="gf-day"><span>{dayLabel(g.date, today)}</span><span className="gf-day-total">Total <Money value={g.total} /></span></div>
          )}
          {g.items.map(t => {
            const cat = categoryInfo(t.category);
            const time = timeLabel(t.created_at);
            return (
              <div className="gf-tx" key={t.id}>
                <CategoryIcon category={t.category} />
                <div style={{ minWidth: 0 }}>
                  <div className="gf-tx-desc">{t.description}{t.recurring_id && <span className="gf-recurring" title="Dicatat otomatis (berulang)"><Repeat size={12} aria-hidden="true" /><span className="gf-sr"> (berulang)</span></span>}</div>
                  <div className="gf-tx-meta">
                    {!groupByDay && <>{t.date.split('-').reverse().join('/')} · </>}
                    {time && <>{time} · </>}{t.account || 'Bank Jago'}
                  </div>
                </div>
                <Chip tone={cat.tone}>{cat.label}</Chip>
                <div className="gf-tx-right">
                  <div className="gf-tx-amount"><Money value={t.amount} signed="-" /></div>
                  <div className="gf-tx-actions">
                    <IconButton size="sm" label={`Ubah transaksi ${t.description}`} icon={<Pencil size={14} />} onClick={() => requirePin(() => onEdit(t))} />
                    <IconButton size="sm" label={`Hapus transaksi ${t.description}`} icon={<Trash2 size={14} />} onClick={() => requirePin(() => setToDelete(t))} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}
      {transactions.length > limit && (
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <Button onClick={() => setLimit(l => l + pageSize)}>
            Tampilkan {Math.min(pageSize, transactions.length - limit)} lagi <span className="gf-muted">({(transactions.length - limit).toLocaleString('id-ID')} tersisa)</span>
          </Button>
        </div>
      )}
      <DeleteTransactionDialog tx={toDelete} onClose={() => setToDelete(null)} onDelete={onDelete} />
    </div>
  );
}

export function DeleteTransactionDialog({ tx, onClose, onDelete }: { tx: Transaction | null; onClose: () => void; onDelete: (id: string) => Promise<void> }) {
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    if (!tx) return;
    setBusy(true);
    try {
      await onDelete(tx.id);
      notify(`Transaksi "${tx.description}" dihapus.`, 'success');
      onClose();
    } catch (err) {
      notify((err as Error)?.message || 'Gagal menghapus transaksi.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={!!tx}
      onClose={onClose}
      dismissible={!busy}
      size="sm"
      title="Hapus transaksi?"
      description="Transaksi akan dihapus permanen dari database."
      initialFocus="[data-cancel]"
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={busy} data-cancel>Batal</Button>
        <Button variant="danger" onClick={confirm} loading={busy} icon={<Trash2 size={15} />}>Ya, hapus</Button>
      </>}
    >
      {tx && (
        <div className="gf-tx" style={{ borderTop: 0, padding: 0 }}>
          <CategoryIcon category={tx.category} />
          <div style={{ minWidth: 0 }}>
            <div className="gf-tx-desc">{tx.description}</div>
            <div className="gf-tx-meta">{tx.date.split('-').reverse().join('/')} · {tx.account || 'Bank Jago'}</div>
          </div>
          <span />
          <div className="gf-tx-right"><div className="gf-tx-amount"><Money value={tx.amount} signed="-" /></div></div>
        </div>
      )}
    </Dialog>
  );
}
