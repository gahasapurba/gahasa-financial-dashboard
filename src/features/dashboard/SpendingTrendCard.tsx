import { useMemo } from 'react';
import type { FinanceView } from '../../app/useFinanceView';
import { budgetTotalOf } from '../../lib/budget';
import { datePeriod, type Period } from '../../lib/period';
import { Card, CardHead } from '../../ui';
import { MONTHS_ID, MONTHS_ID_SHORT, useMoneyText } from '../common';

// Tinggi area batang (px) & tinggi label bulan + jarak (harus sama dengan ui.css .gf-bar).
const BAR_H = 150;
const LABEL_H = 22;

/** Pengeluaran 12 bulan tahun terpilih vs limit 65%; klik batang untuk pindah bulan. */
export default function SpendingTrendCard({ view, period, onPeriodChange }: { view: FinanceView; period: Period; onPeriodChange: (p: Period) => void }) {
  const money = useMoneyText();
  const data = useMemo(() => {
    const spent = Array(12).fill(0) as number[];
    for (const t of view.transactions) {
      const p = datePeriod(t.date);
      if (p.year === period.year) spent[p.month - 1] += Number(t.amount || 0);
    }
    return spent.map((v, i) => ({ month: i + 1, spent: v, limit: budgetTotalOf(view.budgetingList.find(b => b.month === i + 1) || {}, view.rules) }));
  }, [view.transactions, view.budgetingList, view.rules, period.year]);

  const max = Math.max(1, ...data.map(d => Math.max(d.spent, d.limit))) * 1.08;
  const currentLimit = data[period.month - 1]?.limit || 0;
  const totalYear = data.reduce((a, d) => a + d.spent, 0);

  return (
    <Card aria-labelledby="trend-title">
      <CardHead titleId="trend-title" eyebrow={`Tren ${period.year}`} title="Pengeluaran per bulan" actions={<span className="gf-muted" style={{ fontSize: 13 }}>Total {money(totalYear)}</span>} />
      <div className="gf-bars" role="group" aria-label={`Pengeluaran per bulan ${period.year}. Pilih bulan untuk melihat rinciannya.`}>
        {currentLimit > 0 && (
          <div className="gf-bars-limit" style={{ bottom: LABEL_H + (currentLimit / max) * BAR_H }} aria-hidden="true">
            Budget {MONTHS_ID_SHORT[period.month - 1]}
          </div>
        )}
        {data.map(d => {
          const over = d.limit > 0 && d.spent > d.limit;
          return (
            <button
              key={d.month}
              type="button"
              className={`gf-bar${over ? ' is-over' : ''}`}
              aria-current={d.month === period.month ? 'true' : undefined}
              title={`${MONTHS_ID[d.month - 1]} · ${money(d.spent)}`}
              onClick={() => onPeriodChange({ year: period.year, month: d.month })}
            >
              <i style={{ height: Math.max(d.spent > 0 ? 3 : 2, (d.spent / max) * BAR_H) }} />
              <span>{MONTHS_ID_SHORT[d.month - 1]}</span>
              <span className="gf-sr">{` (${MONTHS_ID[d.month - 1]}): ${money(d.spent)}${d.limit ? ` dari budget ${money(d.limit)}` : ''}${over ? ', lewat budget' : ''}`}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
