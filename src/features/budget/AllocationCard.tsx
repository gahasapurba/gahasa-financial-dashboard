import { useState } from 'react';
import { Pencil } from 'lucide-react';
import type { FinanceView } from '../../app/useFinanceView';
import type { BudgetUpdate } from '../../types/models';
import { Button, Card, CardHead, Progress } from '../../ui';
import { EXPENSE_GROUPS, Money, MONTHS_ID } from '../common';
import IncomeDialog from './IncomeDialog';
import { pctLabel } from '../../lib/allocation';

interface Props {
  view: FinanceView;
  requirePin: (action: () => void) => void;
  onSaveBudget: (year: number, month: number, update: BudgetUpdate) => Promise<unknown>;
}

/** Realisasi belanja vs limit per kategori + tombol Ubah income. */
export default function AllocationCard({ view, requirePin, onSaveBudget }: Props) {
  const [editing, setEditing] = useState(false);
  const b = view.currentBudget;
  const remaining = view.budgetTotal - view.actualSpentTotal;
  const notes = b.notes;

  return (
    <Card aria-labelledby="alloc-title">
      <CardHead
        titleId="alloc-title"
        eyebrow={`Alokasi ${MONTHS_ID[b.month - 1]} ${b.year}`}
        title={<>{remaining >= 0 ? 'Sisa budget ' : 'Lewat budget '}<Money value={Math.abs(remaining)} /></>}
        actions={<Button size="sm" icon={<Pencil size={14} />} onClick={() => requirePin(() => setEditing(true))}>Ubah income</Button>}
      />
      {notes && <p className="gf-hint" style={{ marginTop: 8 }}>Keterangan: {notes}</p>}

      <ul style={{ listStyle: 'none', display: 'grid', gap: 16, marginTop: 18 }}>
        {EXPENSE_GROUPS.map(g => {
          const limit = Number(b[g.key] || 0);
          const spent = view.actualSpentByCategory[g.match] || 0;
          const pct = limit > 0 ? Math.round((spent / limit) * 100) : spent > 0 ? 100 : 0;
          const over = spent > limit;
          return (
            <li key={g.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="gf-dot" style={{ background: g.color }} aria-hidden="true" />
                  {g.label} <span className="gf-muted" style={{ fontWeight: 500 }}>{pctLabel(view.totalIncome > 0 && limit > 0 ? (limit / view.totalIncome) * 100 : view.rules.expenses[g.key])}</span>
                </span>
                <span style={{ fontSize: 13 }} className="gf-muted">
                  <Money value={spent} style={{ color: over ? 'var(--danger-ink)' : 'var(--ink)', fontWeight: 600 }} /> / <Money value={limit} />
                </span>
              </div>
              <Progress value={pct} color={over ? 'var(--danger)' : g.color} label={`${g.label}: ${pct}% terpakai`} className="gf-alloc-bar" />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 6 }} className="gf-muted">
                <span style={{ color: over ? 'var(--danger-ink)' : undefined, fontWeight: over ? 700 : 500 }}>{pct}% terpakai</span>
                <span>{over ? 'lewat ' : 'sisa '}<Money value={Math.abs(limit - spent)} /></span>
              </div>
            </li>
          );
        })}
      </ul>

      <IncomeDialog open={editing} onClose={() => setEditing(false)} budget={b} onSave={onSaveBudget} rules={view.rules} />
    </Card>
  );
}
