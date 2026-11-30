import { AlertTriangle } from 'lucide-react';
import type { FinanceView } from '../../app/useFinanceView';
import { budgetAlerts } from '../../lib/alerts';
import { pctLabel } from '../../lib/allocation';
import { EXPENSE_GROUPS, Money, MONTHS_ID } from '../common';

/** Banner kategori yang hampir/sudah melewati budget bulan terpilih. */
export default function BudgetAlerts({ view }: { view: FinanceView }) {
  const alerts = budgetAlerts(EXPENSE_GROUPS, view.currentBudget, view.actualSpentByCategory, view.rules.alertThreshold);
  if (alerts.length === 0) return null;
  const over = alerts.some(a => a.level === 'over');
  return (
    <section className={`gf-alert ${over ? 'gf-alert--danger' : 'gf-alert--warn'} gf-section`} aria-labelledby="alerts-title" style={{ marginTop: 20 }}>
      <AlertTriangle size={18} aria-hidden="true" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 id="alerts-title" style={{ fontSize: 14, fontWeight: 800 }}>
          Peringatan budget {MONTHS_ID[view.currentBudget.month - 1]} · ambang {pctLabel(view.rules.alertThreshold)}
        </h2>
        <ul style={{ listStyle: 'none', marginTop: 6, display: 'grid', gap: 4 }}>
          {alerts.map(a => (
            <li key={a.key}>
              <strong>{a.label}</strong> {a.level === 'over' ? 'lewat budget' : 'hampir habis'} — {a.pct}% terpakai
              (<Money value={a.spent} /> dari <Money value={a.limit} />{a.level === 'over' ? <>, lewat <Money value={a.spent - a.limit} /></> : <>, sisa <Money value={a.limit - a.spent} /></>})
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
