import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type { FinanceView } from '../../app/useFinanceView';
import { useToast } from '../../app/ToastContext';
import { transactionsInPeriod } from '../../lib/budget';
import { summaryRows, transactionRows } from '../../lib/exportData';
import { datePeriod, type Period } from '../../lib/period';
import { buildCsv, buildXlsx, downloadFile } from '../../lib/xlsx';
import type { Transaction } from '../../types/models';
import { Button, Dialog, Segmented } from '../../ui';
import { MONTHS_ID } from '../common';

type Scope = 'filtered' | 'month' | 'year' | 'all';
type Format = 'xlsx' | 'csv';

interface Props {
  open: boolean;
  onClose: () => void;
  view: FinanceView;
  period: Period;
  /** Transaksi hasil filter halaman Transaksi (opsional). */
  filtered?: Transaction[];
  defaultScope?: Scope;
}

/** Unduh transaksi & rekap sebagai Excel (.xlsx) atau CSV. Dibuat di browser; tidak ada data dikirim ke mana pun. */
export default function ExportDialog({ open, onClose, view, period, filtered, defaultScope }: Props) {
  const notify = useToast();
  const [scope, setScope] = useState<Scope>(defaultScope || (filtered ? 'filtered' : 'month'));
  const [format, setFormat] = useState<Format>('xlsx');
  useEffect(() => { if (open) setScope(defaultScope || (filtered ? 'filtered' : 'month')); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const monthLabel = `${MONTHS_ID[period.month - 1]} ${period.year}`;
  const txs = useMemo(() => {
    if (scope === 'filtered') return filtered || [];
    if (scope === 'month') return transactionsInPeriod(view.transactions, period.year, period.month);
    if (scope === 'year') return view.transactions.filter(t => datePeriod(t.date).year === period.year);
    return view.transactions;
  }, [scope, filtered, view.transactions, period.year, period.month]);

  const options: { value: Scope; label: string }[] = [
    ...(filtered ? [{ value: 'filtered' as Scope, label: `Hasil filter (${filtered.length.toLocaleString('id-ID')})` }] : []),
    { value: 'month', label: monthLabel },
    { value: 'year', label: `Tahun ${period.year}` },
    { value: 'all', label: 'Semua' },
  ];

  const run = () => {
    const tag = scope === 'month' ? `${period.year}-${String(period.month).padStart(2, '0')}` : scope === 'year' ? String(period.year) : scope === 'filtered' ? 'filter' : 'semua';
    const base = `gahasa-finance-${tag}`;
    const txRows = transactionRows(txs);
    if (format === 'csv') {
      downloadFile(`${base}-transaksi.csv`, buildCsv(txRows), 'text/csv;charset=utf-8');
    } else {
      const sheets = [{ name: 'Transaksi', rows: txRows, widths: [12, 7, 40, 30, 16, 14] }];
      if (scope === 'month' || scope === 'year') {
        const months = scope === 'month' ? [period.month] : Array.from({ length: 12 }, (_, i) => i + 1);
        sheets.unshift({ name: 'Rekap', rows: summaryRows(view.budgetingList, view.transactions, period.year, months, view.rules), widths: [18, 14, 16, 14, 14, 20, 16] });
      }
      downloadFile(`${base}.xlsx`, buildXlsx(sheets), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
    notify(`${txs.length.toLocaleString('id-ID')} transaksi diekspor.`, 'success');
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="md"
      title="Ekspor data"
      description="File dibuat langsung di perangkat ini. Simpan di tempat aman — isinya data keuangan pribadi."
      footer={<>
        <Button variant="ghost" onClick={onClose}>Batal</Button>
        <Button variant="primary" icon={<Download size={15} />} onClick={run} disabled={txs.length === 0}>Unduh {format === 'xlsx' ? 'Excel' : 'CSV'}</Button>
      </>}
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <div className="gf-field">
          <span className="gf-label">Cakupan</span>
          <Segmented label="Cakupan ekspor" value={scope} onChange={setScope} options={options} />
          <span className="gf-hint">{txs.length.toLocaleString('id-ID')} transaksi{(scope === 'month' || scope === 'year') && format === 'xlsx' ? ' + lembar rekap per bulan' : ''}.</span>
        </div>
        <div className="gf-field">
          <span className="gf-label">Format</span>
          <Segmented label="Format file" value={format} onChange={setFormat} options={[{ value: 'xlsx', label: 'Excel (.xlsx)' }, { value: 'csv', label: 'CSV' }]} />
          <span className="gf-hint">{format === 'xlsx' ? 'Bisa dibuka di Excel, Google Sheets, dan Numbers.' : 'Teks biasa dipisah koma — untuk diimpor ke aplikasi lain.'}</span>
        </div>
      </div>
    </Dialog>
  );
}
