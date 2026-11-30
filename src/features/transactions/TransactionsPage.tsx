import { useState } from 'react';
import { Download, Filter, Plus, Search, X } from 'lucide-react';
import ExportDialog from '../system/ExportDialog';
import type { PageProps } from '../../pages/pages';
import { useTransactionsView } from './useTransactionsView';
import { localDateString } from '../../lib/dates';
import type { AmountRange, SortRule } from '../../lib/transactionFilters';
import { Button, Card, Chip, Dialog, Field } from '../../ui';
import { categoryInfo, Money } from '../common';
import TransactionList from './TransactionList';

const SORT_PRESETS: { id: string; label: string; rules: SortRule[] }[] = [
  { id: 'date-desc', label: 'Tanggal terbaru', rules: [{ field: 'date', order: 'desc' }] },
  { id: 'date-asc', label: 'Tanggal terlama', rules: [{ field: 'date', order: 'asc' }] },
  { id: 'date-amount', label: 'Tanggal terbaru, lalu nominal terbesar', rules: [{ field: 'date', order: 'desc' }, { field: 'amount', order: 'desc' }] },
  { id: 'cat-amount', label: 'Per kategori, nominal terbesar', rules: [{ field: 'category', order: 'asc' }, { field: 'amount', order: 'desc' }] },
  { id: 'acc-date', label: 'Per rekening, tanggal terbaru', rules: [{ field: 'account', order: 'asc' }, { field: 'date', order: 'desc' }] },
  { id: 'amount-desc', label: 'Nominal terbesar', rules: [{ field: 'amount', order: 'desc' }] },
  { id: 'amount-asc', label: 'Nominal terkecil', rules: [{ field: 'amount', order: 'asc' }] },
  { id: 'description-asc', label: 'Nama (A–Z)', rules: [{ field: 'description', order: 'asc' }] },
  { id: 'category-asc', label: 'Kategori (A–Z)', rules: [{ field: 'category', order: 'asc' }] },
  { id: 'account-asc', label: 'Rekening (A–Z)', rules: [{ field: 'account', order: 'asc' }] },
];

const AMOUNT_RANGES: { id: AmountRange; label: string }[] = [
  { id: 'ALL', label: 'Semua nominal' },
  { id: 'UNDER_50K', label: '< Rp50.000' },
  { id: '50K_200K', label: 'Rp50.000–200.000' },
  { id: '200K_1M', label: 'Rp200.000–1.000.000' },
  { id: 'OVER_1M', label: '> Rp1.000.000' },
];

const presetOf = (rules: SortRule[]) => SORT_PRESETS.find(p => JSON.stringify(p.rules) === JSON.stringify(rules))?.id || 'date-desc';
const shiftDays = (date: string, days: number) => {
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return localDateString(d);
};

/** Semua transaksi: cari, filter (kategori, rekening, tanggal, nominal), urutkan. */
export default function TransactionsPage(p: PageProps) {
  const tv = useTransactionsView({
    transactions: p.view.transactions,
    onAddClick: p.onAddClick,
    onEditTransaction: p.onEditTransaction,
    onDeleteTransaction: p.onDeleteTransaction,
    selectedMonth: 'ALL',
    selectedYear: 'ALL',
    categories: p.view.expenseCategories,
    hideValues: p.hideValues,
    onRequirePin: p.requirePin,
  });
  const [filterOpen, setFilterOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const preset = presetOf(tv.sortRules);
  const byDate = tv.sortRules[0]?.field === 'date';
  const today = localDateString();

  const chips: { key: string; label: string; clear: () => void }[] = [
    ...tv.selectedCategories.map(c => ({ key: `c-${c}`, label: categoryInfo(c).label, clear: () => tv.toggleCategory(c) })),
    ...tv.selectedAccounts.map(a => ({ key: `a-${a}`, label: a, clear: () => tv.toggleAccount(a) })),
    ...(tv.startDate || tv.endDate ? [{ key: 'd', label: `${tv.startDate ? tv.startDate.split('-').reverse().join('/') : '…'} – ${tv.endDate ? tv.endDate.split('-').reverse().join('/') : '…'}`, clear: () => { tv.setStartDate(''); tv.setEndDate(''); } }] : []),
    ...(tv.amountRange !== 'ALL' ? [{ key: 'n', label: AMOUNT_RANGES.find(r => r.id === tv.amountRange)?.label || '', clear: () => tv.setAmountRange('ALL') }] : []),
  ];
  // Filter di luar pencarian
  const filterCount = chips.length;

  const filterBody = (
    <div style={{ display: 'grid', gap: 18 }}>
      <fieldset style={{ border: 0, display: 'grid', gap: 8 }}>
        <legend className="gf-label" style={{ marginBottom: 8 }}>Kategori</legend>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {tv.categories.map(c => (
            <button key={c.id} type="button" className="gf-chip" aria-pressed={tv.selectedCategories.includes(c.name)} onClick={() => tv.toggleCategory(c.name)}>
              <span className="gf-dot" style={{ background: categoryInfo(c.name).color }} aria-hidden="true" />{categoryInfo(c.name).label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset style={{ border: 0 }}>
        <legend className="gf-label" style={{ marginBottom: 8 }}>Rekening</legend>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {tv.availableAccounts.map(a => (
            <button key={a} type="button" className="gf-chip" aria-pressed={tv.selectedAccounts.includes(a)} onClick={() => tv.toggleAccount(a)}>{a}</button>
          ))}
        </div>
      </fieldset>
      <fieldset style={{ border: 0 }}>
        <legend className="gf-label" style={{ marginBottom: 8 }}>Rentang tanggal</legend>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <button type="button" className="gf-chip" aria-pressed={tv.startDate === today && tv.endDate === today} onClick={() => { tv.setStartDate(today); tv.setEndDate(today); }}>Hari ini</button>
          <button type="button" className="gf-chip" aria-pressed={tv.startDate === shiftDays(today, -6) && tv.endDate === today} onClick={() => { tv.setStartDate(shiftDays(today, -6)); tv.setEndDate(today); }}>7 hari terakhir</button>
          <button type="button" className="gf-chip" aria-pressed={tv.startDate === shiftDays(today, -29) && tv.endDate === today} onClick={() => { tv.setStartDate(shiftDays(today, -29)); tv.setEndDate(today); }}>30 hari terakhir</button>
        </div>
        <div className="gf-grid-2" style={{ gap: 10 }}>
          <Field label="Dari"><input type="date" className="gf-input" value={tv.startDate} min={tv.dateBounds.min} max={tv.endDate || tv.dateBounds.max} onChange={(e) => tv.setStartDate(e.target.value)} /></Field>
          <Field label="Sampai"><input type="date" className="gf-input" value={tv.endDate} min={tv.startDate || tv.dateBounds.min} max={tv.dateBounds.max} onChange={(e) => tv.setEndDate(e.target.value)} /></Field>
        </div>
      </fieldset>
      <fieldset style={{ border: 0 }}>
        <legend className="gf-label" style={{ marginBottom: 8 }}>Nominal</legend>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {AMOUNT_RANGES.map(r => (
            <button key={r.id} type="button" className="gf-chip" aria-pressed={tv.amountRange === r.id} onClick={() => tv.setAmountRange(r.id)}>{r.label}</button>
          ))}
        </div>
      </fieldset>
    </div>
  );

  return (
    <>
      <Card aria-labelledby="all-tx-title">
        <div className="gf-card-head">
          <div>
            <div className="gf-eyebrow">Semua tahun</div>
            <h1 className="gf-title" id="all-tx-title">Transaksi</h1>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button icon={<Download size={15} />} onClick={() => setExportOpen(true)}>Ekspor</Button>
            <Button variant="primary" icon={<Plus size={15} />} onClick={p.onAddClick} className="gf-hide-m">Catat</Button>
          </div>
        </div>

        <div className="gf-tx-toolbar">
          <div className="gf-input-icon" style={{ flex: 1, minWidth: 0 }}>
            <Search size={16} aria-hidden="true" />
            <label className="gf-sr" htmlFor="tx-search">Cari transaksi</label>
            <input id="tx-search" type="search" className="gf-input" placeholder="Cari deskripsi, kategori, atau rekening…" value={tv.searchQuery} onChange={(e) => tv.setSearchQuery(e.target.value)} />
          </div>
          <Button icon={<Filter size={15} />} onClick={() => setFilterOpen(true)} aria-haspopup="dialog">
            Filter{filterCount > 0 && <Chip tone="accent">{filterCount}</Chip>}
          </Button>
          <div>
            <label className="gf-sr" htmlFor="tx-sort">Urutkan</label>
            <select id="tx-sort" className="gf-select" value={preset} onChange={(e) => tv.setSortRules(SORT_PRESETS.find(s => s.id === e.target.value)!.rules)}>
              {SORT_PRESETS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
        </div>

        {chips.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }} aria-label="Filter aktif">
            {chips.map(c => (
              <button key={c.key} type="button" className="gf-chip" aria-pressed="true" onClick={c.clear} aria-label={`Hapus filter ${c.label}`}>
                {c.label} <X size={12} aria-hidden="true" />
              </button>
            ))}
            <button type="button" className="gf-btn gf-btn--ghost gf-btn--sm" onClick={tv.clearAllFilters}>Hapus semua filter</button>
          </div>
        )}

        <div className="gf-tx-summary" role="status">
          <span><strong>{tv.filteredTransactions.length.toLocaleString('id-ID')}</strong> transaksi{tv.activeFilterCount > 0 && ` dari ${tv.transactions.length.toLocaleString('id-ID')}`}</span>
          <span>Total <Money value={tv.totalFilteredAmount} /></span>
        </div>

        <TransactionList
          key={`${preset}|${tv.searchQuery}|${chips.map(c => c.key).join(',')}`}
          transactions={tv.filteredTransactions}
          groupByDay={byDate}
          pageSize={30}
          emptyText={tv.activeFilterCount > 0 ? 'Tidak ada transaksi yang cocok dengan filter.' : 'Belum ada transaksi.'}
          onEdit={p.onEditTransaction}
          onDelete={p.onDeleteTransaction}
          requirePin={p.requirePin}
        />
      </Card>

      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} view={p.view} period={p.period} filtered={tv.filteredTransactions} defaultScope={tv.activeFilterCount > 0 ? 'filtered' : 'all'} />

      <Dialog
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter transaksi"
        size="md"
        footer={<>
          <Button variant="ghost" onClick={tv.clearAllFilters}>Atur ulang</Button>
          <Button variant="primary" onClick={() => setFilterOpen(false)}>Lihat {tv.filteredTransactions.length.toLocaleString('id-ID')} transaksi</Button>
        </>}
      >
        {filterBody}
      </Dialog>
    </>
  );
}
