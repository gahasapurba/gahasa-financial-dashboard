import type { BudgetMonth, Transaction } from '../types/models';
import type { AllocationRules } from './allocation';
import { budgetTotalOf, savingsAllocatedOf, totalIncomeOf } from './budget';
import { datePeriod } from './period';
import type { Cell } from './xlsx';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function timeOf(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Baris transaksi untuk ekspor (urut tanggal lalu jam, terlama dulu). */
export function transactionRows(txs: Transaction[]): Cell[][] {
  const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date) || String(a.created_at || '').localeCompare(String(b.created_at || '')));
  return [
    ['Tanggal', 'Jam', 'Deskripsi', 'Kategori', 'Rekening', 'Nominal'],
    ...sorted.map(t => [t.date, timeOf(t.created_at), t.description, t.category, t.account || 'Bank Jago', Number(t.amount)]),
  ];
}

/** Rekap per bulan (income, budget, pengeluaran, selisih, tabungan) untuk bulan-bulan yang diminta. */
export function summaryRows(budgeting: BudgetMonth[], txs: Transaction[], year: number, months: number[], rules: AllocationRules): Cell[][] {
  const spent = new Map<number, number>();
  for (const t of txs) {
    const p = datePeriod(t.date);
    if (p.year === year) spent.set(p.month, (spent.get(p.month) || 0) + Number(t.amount || 0));
  }
  const rows: Cell[][] = [['Bulan', 'Income', 'Budget belanja', 'Pengeluaran', 'Selisih', 'Tabungan & investasi', 'Jumlah transaksi']];
  const counts = new Map<number, number>();
  for (const t of txs) { const p = datePeriod(t.date); if (p.year === year) counts.set(p.month, (counts.get(p.month) || 0) + 1); }
  let ti = 0, tb = 0, ts = 0, tv = 0, tc = 0;
  for (const m of months) {
    const b = budgeting.find(x => x.month === m) || ({} as Partial<BudgetMonth>);
    const income = totalIncomeOf(b);
    const budget = budgetTotalOf(b, rules);
    const s = spent.get(m) || 0;
    const sav = savingsAllocatedOf(b, rules);
    const c = counts.get(m) || 0;
    ti += income; tb += budget; ts += s; tv += sav; tc += c;
    rows.push([`${MONTHS[m - 1]} ${year}`, income, budget, s, budget - s, sav, c]);
  }
  if (months.length > 1) rows.push(['Total', ti, tb, ts, tb - ts, tv, tc]);
  return rows;
}
