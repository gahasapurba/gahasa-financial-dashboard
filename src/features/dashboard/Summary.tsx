import { ArrowDownLeft, ArrowUpRight, PiggyBank } from 'lucide-react';
import type { FinanceView } from '../../app/useFinanceView';
import { Card, Chip, Progress } from '../../ui';
import { Money, MONTHS_ID } from '../common';
import { expensePct, pctLabel, savingsPct } from '../../lib/allocation';

/** Kartu net worth (likuid + non-likuid) dengan progres menuju target. */
export function NetWorthHero({ view }: { view: FinanceView }) {
  const liquid = view.liquidData.totalBankJagoLiquid || 0;
  const nonLiquid = view.totalNetWorth - liquid;
  const target = view.liquidData.netWorthTarget || 0;
  const pct = target > 0 ? (view.totalNetWorth / target) * 100 : 0;
  return (
    <section className="gf-hero" aria-labelledby="nw-title">
      <div className="gf-hero-label" id="nw-title">Total Net Worth</div>
      <div className="gf-hero-value"><Money value={view.totalNetWorth} /></div>
      <div className="gf-hero-sub">Likuid <Money value={liquid} /> · Non-likuid <Money value={nonLiquid} /></div>
      {target > 0 ? (
        <>
          <Progress value={pct} label="Progres menuju target net worth" />
          <div className="gf-hero-meta">
            <span>{pct.toLocaleString('id-ID', { maximumFractionDigits: 1 })}% menuju target</span>
            <span>Target <Money value={target} /></span>
          </div>
        </>
      ) : (
        <div className="gf-hero-meta"><span>Target net worth belum diatur.</span></div>
      )}
    </section>
  );
}

/** Tiga angka utama bulan terpilih. */
export function KpiStack({ view }: { view: FinanceView }) {
  const remaining = view.budgetTotal - view.actualSpentTotal;
  const usedPct = view.budgetTotal > 0 ? Math.round((view.actualSpentTotal / view.budgetTotal) * 100) : 0;
  const over = remaining < 0;
  const monthLabel = MONTHS_ID[view.currentBudget.month - 1];
  const bonus = Number(view.currentBudget.bonus_allowance || 0);
  return (
    <div className="gf-kpis">
      <Card className="gf-kpi" as="div">
        <span className="gf-kpi-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }} aria-hidden="true"><ArrowDownLeft size={18} /></span>
        <div style={{ minWidth: 0 }}>
          <div className="gf-kpi-label">Income {monthLabel}</div>
          <div className="gf-kpi-value"><Money value={view.totalIncome} /></div>
        </div>
        <div className="gf-kpi-side">{bonus > 0 ? <Chip tone="accent">+ bonus</Chip> : view.totalIncome === 0 ? <Chip tone="warn">Belum diisi</Chip> : null}</div>
      </Card>
      <Card className="gf-kpi" as="div">
        <span className="gf-kpi-icon" style={{ background: 'var(--danger-soft)', color: 'var(--danger-ink)' }} aria-hidden="true"><ArrowUpRight size={18} /></span>
        <div style={{ minWidth: 0 }}>
          <div className="gf-kpi-label">Pengeluaran · budget {pctLabel(expensePct(view.rules))} <Money value={view.budgetTotal} /></div>
          <div className="gf-kpi-value"><Money value={view.actualSpentTotal} /></div>
        </div>
        <div className="gf-kpi-side">
          <Chip tone={over ? 'danger' : usedPct >= view.rules.alertThreshold ? 'warn' : 'default'}>{usedPct}%</Chip>
          <div style={{ marginTop: 4, color: over ? 'var(--danger-ink)' : undefined }}>{over ? 'Lewat ' : 'Sisa '}<Money value={Math.abs(remaining)} /></div>
        </div>
      </Card>
      <Card className="gf-kpi" as="div">
        <span className="gf-kpi-icon" style={{ background: 'var(--info-soft)', color: 'var(--info-ink)' }} aria-hidden="true"><PiggyBank size={18} /></span>
        <div style={{ minWidth: 0 }}>
          <div className="gf-kpi-label">Tabungan & investasi {pctLabel(savingsPct(view.rules))}</div>
          <div className="gf-kpi-value"><Money value={view.savingsAllocated} /></div>
        </div>
        <div className="gf-kpi-side">6 kantong</div>
      </Card>
    </div>
  );
}
