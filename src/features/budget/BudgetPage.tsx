import { useState } from 'react';
import { Coins, Pencil, SlidersHorizontal } from 'lucide-react';
import type { PageProps } from '../../pages/pages';
import { savingsAllocatedOf, totalIncomeOf } from '../../lib/budget';
import { pctLabel, SAVINGS_KEYS, SAVINGS_LABELS, savingsPct, type SavingsKey } from '../../lib/allocation';
import type { BudgetMonth } from '../../types/models';
import { Button, Card, CardHead, Chip, IconButton } from '../../ui';
import { Money, MONTHS_ID } from '../common';
import AllocationCard from './AllocationCard';
import IncomeDialog from './IncomeDialog';
import AllocationRulesDialog from './AllocationRulesDialog';
import RecurringCard from '../recurring/RecurringCard';

const POCKET_COLORS: Record<SavingsKey, string> = {
  general_savings: '#10b981', marriage_savings: '#14b8a6', family_savings: '#06b6d4',
  social_savings: '#3b82f6', emergency_savings: '#ef4444', investments: '#f59e0b',
};

/** Budget & Tabungan: alokasi belanja, tabungan 35%, dan income tiap bulan. */
export default function BudgetPage(p: PageProps) {
  const { view, period } = p;
  const b = view.currentBudget;
  const income = view.totalIncome;
  const rules = view.rules;
  // Nominal tersimpan bulan ini; bila belum ada, hitung dari aturan.
  const pocket = (k: SavingsKey) => Number(b[k] || 0) || Math.round((income * rules.savings[k]) / 100);
  const invest = pocket('investments');
  const emas = Math.round((invest * rules.goldShare) / 100);
  const saham = invest - emas;
  const totalSavings = savingsAllocatedOf(b, rules);
  const [editMonth, setEditMonth] = useState<BudgetMonth | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  return (
    <>
      <h1 className="gf-sr">Budget & Tabungan {MONTHS_ID[period.month - 1]} {period.year}</h1>
      <div className="gf-grid-2">
        <AllocationCard view={view} requirePin={p.requirePin} onSaveBudget={p.onSaveBudget} />

        <Card aria-labelledby="sav-title">
          <CardHead
            titleId="sav-title"
            eyebrow={`Tabungan & investasi · ${MONTHS_ID[b.month - 1]}`}
            title={<>Ke kantong Bank Jago · <Money value={totalSavings} /></>}
            actions={<Button size="sm" icon={<SlidersHorizontal size={14} />} onClick={() => p.requirePin(() => setRulesOpen(true))}>Atur alokasi</Button>}
          />
          <ul className="gf-pockets" style={{ listStyle: 'none', marginTop: 16 }}>
            {SAVINGS_KEYS.filter(k => k !== 'investments').map(k => (
              <li key={k} className="gf-pocket">
                <div className="gf-pocket-name"><span className="gf-dot" style={{ background: POCKET_COLORS[k] }} aria-hidden="true" />{SAVINGS_LABELS[k]} · {pctLabel(rules.savings[k])}</div>
                <div className="gf-pocket-value"><Money value={pocket(k)} /></div>
              </li>
            ))}
          </ul>
          <div className="gf-pocket" style={{ marginTop: 12, borderColor: 'var(--warn)', background: 'var(--warn-soft)' }}>
            <div className="gf-pocket-name" style={{ color: 'var(--warn)', flexWrap: 'wrap' }}><Coins size={14} aria-hidden="true" /> Investasi {pctLabel(rules.savings.investments)} · <Money value={invest} /> <Chip tone="warn">{rules.goldShare}% emas · {100 - rules.goldShare}% saham</Chip></div>
            <div className="gf-pockets" style={{ marginTop: 10 }}>
              <div><div className="gf-hint">Emas</div><div className="gf-pocket-value"><Money value={emas} /></div></div>
              <div><div className="gf-hint">Saham & reksadana</div><div className="gf-pocket-value"><Money value={saham} /></div></div>
            </div>
          </div>
          <p className="gf-hint" style={{ marginTop: 12 }}>
            {income === 0 ? 'Income bulan ini belum diisi — tekan “Ubah income”.' : `Aturan saat ini: tabungan ${pctLabel(savingsPct(rules))} dari income.`}
          </p>
        </Card>
      </div>

      <RecurringCard rules={view.recurring} categories={view.expenseCategories} requirePin={p.requirePin} />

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

      <AllocationRulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} rules={rules} currentBudget={b} onSaveBudget={p.onSaveBudget} />

      {editMonth && (
        <IncomeDialog open onClose={() => setEditMonth(null)} budget={{ ...editMonth, year: period.year }} onSave={p.onSaveBudget} rules={rules} />
      )}
    </>
  );
}
