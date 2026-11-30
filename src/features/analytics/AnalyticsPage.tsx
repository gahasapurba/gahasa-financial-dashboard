import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import ExportDialog from '../system/ExportDialog';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PageProps } from '../../pages/pages';
import { useTheme } from '../../app/ThemeContext';
import { budgetTotalOf, savingsAllocatedOf, totalIncomeOf } from '../../lib/budget';
import { datePeriod } from '../../lib/period';
import { Button, Card, CardHead, Chip } from '../../ui';
import { Money, MONTHS_ID, MONTHS_ID_SHORT, useMoneyText } from '../common';

const COLORS = {
  light: { income: '#2563eb', spent: '#e11d48', savings: '#059669', grid: 'rgba(15,23,42,0.08)', axis: '#526078', tipBg: '#ffffff', tipBorder: 'rgba(15,23,42,0.12)', ink: '#0b1324' },
  dark: { income: '#60a5fa', spent: '#fb7185', savings: '#34d399', grid: 'rgba(255,255,255,0.07)', axis: '#94a3b8', tipBg: '#162238', tipBorder: 'rgba(255,255,255,0.16)', ink: '#f1f5f9' },
};

const compact = (v: number) => (v >= 1e6 ? `${(v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt` : v >= 1e3 ? `${Math.round(v / 1e3)} rb` : String(v));

/** Rangkuman 12 bulan: income, pengeluaran, tabungan, dan akumulasi saldo likuid. */
export default function AnalyticsPage(p: PageProps) {
  const { view, period } = p;
  const { theme } = useTheme();
  const c = COLORS[theme];
  const money = useMoneyText();
  const [exportOpen, setExportOpen] = useState(false);

  const rows = useMemo(() => {
    const spent = new Map<number, number>();
    for (const t of view.transactions) {
      const d = datePeriod(t.date);
      if (d.year === period.year) spent.set(d.month, (spent.get(d.month) || 0) + Number(t.amount || 0));
    }
    let running = Number(view.liquidData.pastSavingsTotal || 0);
    return view.budgetingList.map(b => {
      const income = totalIncomeOf(b);
      // Nominal tersimpan per bulan (mengikuti aturan saat income disimpan).
      const savings = savingsAllocatedOf(b, view.rules);
      const budget = budgetTotalOf(b, view.rules);
      const hasData = spent.has(b.month);
      const actual = spent.get(b.month) || 0;
      running += savings;
      return { month: b.month, label: MONTHS_ID_SHORT[b.month - 1], income, savings, budget, actual, hasData, cumulative: running };
    });
  }, [view.transactions, view.budgetingList, view.liquidData.pastSavingsTotal, view.rules, period.year]);

  const totals = rows.reduce((a, r) => ({ income: a.income + r.income, actual: a.actual + r.actual, savings: a.savings + r.savings, months: a.months + (r.hasData ? 1 : 0) }), { income: 0, actual: 0, savings: 0, months: 0 });
  const top = (key: 'income' | 'actual') => rows.reduce((m, r) => (r[key] > m[key] ? r : m), rows[0] || { month: 1, income: 0, actual: 0 });
  const topIncome = top('income');
  const topSpend = top('actual');

  const tooltip = {
    contentStyle: { background: c.tipBg, border: `1px solid ${c.tipBorder}`, borderRadius: 12, color: c.ink, fontSize: 13 },
    labelStyle: { color: c.ink, fontWeight: 700 },
    formatter: (v: unknown) => money(v),
    cursor: { fill: theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' },
  };

  return (
    <>
      <h1 className="gf-sr">Diagram tahunan {period.year}</h1>
      <div className="gf-grid-4">
        <Card as="div" className="gf-stat"><div className="gf-kpi-label">Income {period.year}</div><div className="gf-kpi-value"><Money value={totals.income} /></div><div className="gf-hint">Tertinggi: {MONTHS_ID[topIncome.month - 1]}</div></Card>
        <Card as="div" className="gf-stat"><div className="gf-kpi-label">Pengeluaran {period.year}</div><div className="gf-kpi-value"><Money value={totals.actual} /></div><div className="gf-hint">Tertinggi: {totals.actual > 0 ? MONTHS_ID[topSpend.month - 1] : '—'}</div></Card>
        <Card as="div" className="gf-stat"><div className="gf-kpi-label">Tabungan & investasi</div><div className="gf-kpi-value"><Money value={totals.savings} /></div><div className="gf-hint">Ke kantong Bank Jago</div></Card>
        <Card as="div" className="gf-stat"><div className="gf-kpi-label">Rata-rata belanja/bulan</div><div className="gf-kpi-value"><Money value={totals.months ? Math.round(totals.actual / totals.months) : 0} /></div><div className="gf-hint">{totals.months} bulan dengan data</div></Card>
      </div>

      <div className="gf-grid-2 gf-section">
        <Card aria-labelledby="cmp-title">
          <CardHead titleId="cmp-title" eyebrow={`Per bulan · ${period.year}`} title="Income, pengeluaran & tabungan" />
          <div className="gf-chart" role="img" aria-label={`Grafik batang income, pengeluaran, dan tabungan per bulan ${period.year}. Rincian angka ada di tabel di bawah.`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barGap={2}>
                <CartesianGrid vertical={false} stroke={c.grid} />
                <XAxis dataKey="label" stroke={c.axis} fontSize={11} tickLine={false} axisLine={false} interval={0} />
                <YAxis stroke={c.axis} fontSize={11} tickLine={false} axisLine={false} tickFormatter={compact} width={52} />
                <Tooltip {...tooltip} />
                <Legend wrapperStyle={{ fontSize: 12, color: c.axis }} iconType="circle" />
                <Bar dataKey="income" name="Income" fill={c.income} radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual" name="Pengeluaran" fill={c.spent} radius={[4, 4, 0, 0]} />
                <Bar dataKey="savings" name="Tabungan" fill={c.savings} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card aria-labelledby="cum-title">
          <CardHead titleId="cum-title" eyebrow="Saldo likuid" title="Akumulasi tabungan" actions={<span className="gf-muted" style={{ fontSize: 13 }}>Akhir tahun {money(rows[rows.length - 1]?.cumulative || 0)}</span>} />
          <div className="gf-chart" role="img" aria-label={`Grafik akumulasi tabungan likuid sepanjang ${period.year}.`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="cumFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={c.savings} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={c.savings} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={c.grid} />
                <XAxis dataKey="label" stroke={c.axis} fontSize={11} tickLine={false} axisLine={false} interval={0} />
                <YAxis stroke={c.axis} fontSize={11} tickLine={false} axisLine={false} tickFormatter={compact} width={52} />
                <Tooltip {...tooltip} />
                <Area type="monotone" dataKey="cumulative" name="Akumulasi" stroke={c.savings} strokeWidth={2.5} fill="url(#cumFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="gf-section" aria-labelledby="recap-title">
        <CardHead titleId="recap-title" eyebrow={`Rekap ${period.year}`} title="Tabel 12 bulan" actions={<Button size="sm" icon={<Download size={14} />} onClick={() => setExportOpen(true)}>Ekspor</Button>} />
        <div className="gf-table-wrap" style={{ marginTop: 12 }}>
          <table className="gf-table">
            <thead>
              <tr>
                <th scope="col">Bulan</th><th scope="col" className="gf-r gf-hide-m">Income</th><th scope="col" className="gf-r gf-hide-m">Budget</th>
                <th scope="col" className="gf-r">Pengeluaran</th><th scope="col" className="gf-r">Selisih</th><th scope="col" className="gf-r gf-hide-m">Tabungan</th><th scope="col" className="gf-r gf-hide-m">Akumulasi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const diff = r.budget - r.actual;
                return (
                  <tr key={r.month} aria-current={r.month === period.month ? 'true' : undefined}>
                    <th scope="row">{MONTHS_ID[r.month - 1]}</th>
                    <td className="gf-r gf-hide-m"><Money value={r.income} /></td>
                    <td className="gf-r gf-hide-m"><Money value={r.budget} /></td>
                    <td className="gf-r">{r.hasData ? <Money value={r.actual} /> : <Chip>Tidak ada data</Chip>}</td>
                    <td className="gf-r" style={{ color: r.hasData && diff < 0 ? 'var(--danger-ink)' : undefined }}>{r.hasData ? <><span className="gf-sr">{diff < 0 ? 'lewat budget' : 'sisa'} </span><Money value={Math.abs(diff)} signed={diff < 0 ? '-' : '+'} /></> : '—'}</td>
                    <td className="gf-r gf-hide-m"><Money value={r.savings} /></td>
                    <td className="gf-r gf-hide-m"><Money value={r.cumulative} /></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td className="gf-r gf-hide-m"><Money value={totals.income} /></td>
                <td className="gf-r gf-hide-m"><Money value={rows.reduce((a, r) => a + r.budget, 0)} /></td>
                <td className="gf-r"><Money value={totals.actual} /></td>
                <td />
                <td className="gf-r gf-hide-m"><Money value={totals.savings} /></td>
                <td className="gf-hide-m" />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="gf-hint" style={{ marginTop: 10 }}>Akumulasi dimulai dari tabungan tahun-tahun sebelumnya (<Money value={view.liquidData.pastSavingsTotal} />).</p>
      </Card>
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} view={view} period={period} defaultScope="year" />
    </>
  );
}
