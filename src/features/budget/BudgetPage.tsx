import { useState } from 'react';
import { Coins, Pencil } from 'lucide-react';
import type { PageProps } from '../../pages/pages';
import { SAVINGS_ALLOCATION, totalIncomeOf } from '../../lib/budget';
import type { BudgetMonth } from '../../types/models';
import { Card, CardHead, Chip, IconButton } from '../../ui';
import { Money, MONTHS_ID } from '../common';
import AllocationCard from './AllocationCard';
import IncomeDialog from './IncomeDialog';

const POCKETS: { key: keyof typeof SAVINGS_ALLOCATION; label: string; color: string }[] = [
  { key: 'general_savings', label: 'General Savings', color: '#10b981' },
  { key: 'marriage_savings', label: 'Marriage Savings', color: '#14b8a6' },
  { key: 'family_savings', label: 'Family Savings', color: '#06b6d4' },
  { key: 'social_savings', label: 'Social Savings', color: '#3b82f6' },
  { key: 'emergency_savings', label: 'Emergency Savings', color: '#ef4444' },
];

/** Budget & Tabungan: alokasi belanja, tabungan 35%, dan income tiap bulan. */
export default function BudgetPage(p: PageProps) {
  const { view, period } = p;
  const b = view.currentBudget;
  const income = view.totalIncome;
  const invest = Math.round(income * SAVINGS_ALLOCATION.investments);
  const emas = Math.round(income * 0.025);
  const saham = invest - emas;
  const [editMonth, setEditMonth] = useState<BudgetMonth | null>(null);

  return (
    <>
      <h1 className="gf-sr">Budget & Tabungan {MONTHS_ID[period.month - 1]} {period.year}</h1>
      <div className="gf-grid-2">
        <AllocationCard view={view} requirePin={p.requirePin} onSaveBudget={p.onSaveBudget} />

        <Card aria-labelledby="sav-title">
          <CardHead titleId="sav-title" eyebrow={`Tabungan 35% · ${MONTHS_ID[b.month - 1]}`} title={<>Ke kantong Bank Jago · <Money value={Math.round(income * 0.35)} /></>} />
          <ul className="gf-pockets" style={{ listStyle: 'none', marginTop: 16 }}>
            {POCKETS.map(x => (
              <li key={x.key} className="gf-pocket">
                <div className="gf-pocket-name"><span className="gf-dot" style={{ background: x.color }} aria-hidden="true" />{x.label} · {SAVINGS_ALLOCATION[x.key] * 100}%</div>
                <div className="gf-pocket-value"><Money value={Math.round(income * SAVINGS_ALLOCATION[x.key])} /></div>
              </li>
            ))}
          </ul>
          <div className="gf-pocket" style={{ marginTop: 12, borderColor: 'var(--warn)', background: 'var(--warn-soft)' }}>
            <div className="gf-pocket-name" style={{ color: 'var(--warn)' }}><Coins size={14} aria-hidden="true" /> Investasi 5% · <Money value={invest} /> <Chip tone="warn">50% emas · 50% saham</Chip></div>
            <div className="gf-pockets" style={{ marginTop: 10 }}>
              <div><div className="gf-hint">Emas (2,5%)</div><div className="gf-pocket-value"><Money value={emas} /></div></div>
              <div><div className="gf-hint">Saham & reksadana (2,5%)</div><div className="gf-pocket-value"><Money value={saham} /></div></div>
            </div>
          </div>
          {income === 0 && <p className="gf-hint" style={{ marginTop: 12 }}>Income bulan ini belum diisi — tekan “Ubah income”.</p>}
        </Card>
      </div>

      <Card className="gf-section" aria-labelledby="months-title">
        <CardHead titleId="months-title" eyebrow={`Tahun ${period.year}`} title={<>Income per bulan · <Money value={view.budgetingList.reduce((a, m) => a + totalIncomeOf(m), 0)} /></>} />
        <div className="gf-table-wrap" style={{ marginTop: 12 }}>
          <table className="gf-table">
            <thead>
              <tr><th scope="col">Bulan</th><th scope="col" className="gf-r gf-hide-m">Gaji</th><th scope="col" className="gf-r gf-hide-m">Bonus</th><th scope="col" className="gf-r">Total</th><th scope="col" className="gf-hide-m">Keterangan</th><th scope="col"><span className="gf-sr">Aksi</span></th></tr>
            </thead>
            <tbody>
              {view.budgetingList.map(m => {
                const total = totalIncomeOf(m);
                const current = m.month === period.month;
                return (
                  <tr key={m.month} aria-current={current ? 'true' : undefined}>
                    <th scope="row">{MONTHS_ID[m.month - 1]}{current && <span className="gf-sr"> (bulan terpilih)</span>}</th>
                    <td className="gf-r gf-hide-m"><Money value={m.monthly_salary} /></td>
                    <td className="gf-r gf-hide-m"><Money value={m.bonus_allowance} /></td>
                    <td className="gf-r" style={{ fontWeight: 700 }}>{total > 0 ? <Money value={total} /> : <Chip tone="warn">Belum diisi</Chip>}</td>
                    <td className="gf-muted gf-hide-m" style={{ maxWidth: 260 }}>{m.notes || '—'}</td>
                    <td className="gf-r">
                      <IconButton size="sm" label={`Ubah income ${MONTHS_ID[m.month - 1]}`} icon={<Pencil size={14} />} onClick={() => p.requirePin(() => setEditMonth(m))} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {editMonth && (
        <IncomeDialog open onClose={() => setEditMonth(null)} budget={{ ...editMonth, year: period.year }} onSave={p.onSaveBudget} />
      )}
    </>
  );
}
