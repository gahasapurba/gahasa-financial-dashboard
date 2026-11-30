import { useMemo } from 'react';
import { Link, useLocation } from 'react-router';
import { ArrowRight } from 'lucide-react';
import type { PageProps } from '../../pages/pages';
import { transactionsInPeriod } from '../../lib/budget';
import { filterAndSortTransactions, DEFAULT_SORT } from '../../lib/transactionFilters';
import { Card, CardHead } from '../../ui';
import AllocationCard from '../budget/AllocationCard';
import TransactionList from '../transactions/TransactionList';
import { Money, MONTHS_ID } from '../common';
import { KpiStack, NetWorthHero } from './Summary';
import SpendingTrendCard from './SpendingTrendCard';
import BudgetAlerts from './BudgetAlerts';

export default function DashboardPage(p: PageProps) {
  const { view, period } = p;
  const { search } = useLocation();
  const monthTx = useMemo(
    () => filterAndSortTransactions(transactionsInPeriod(view.transactions, period.year, period.month), {}, DEFAULT_SORT),
    [view.transactions, period.year, period.month],
  );

  return (
    <>
      <h1 className="gf-sr">Ringkasan {MONTHS_ID[period.month - 1]} {period.year}</h1>
      <div className="gf-hero-wrap">
        <NetWorthHero view={view} />
        <KpiStack view={view} />
      </div>

      <BudgetAlerts view={view} />

      <div className="gf-grid-2 gf-section">
        <AllocationCard view={view} requirePin={p.requirePin} onSaveBudget={p.onSaveBudget} />
        <SpendingTrendCard view={view} period={period} onPeriodChange={p.onPeriodChange} />
      </div>

      <Card className="gf-section" aria-labelledby="tx-title">
        <CardHead
          titleId="tx-title"
          eyebrow="Transaksi"
          title={<>{MONTHS_ID[period.month - 1]} {period.year} · {monthTx.length.toLocaleString('id-ID')} transaksi</>}
          actions={<Link className="gf-btn gf-btn--sm" to={{ pathname: '/transaksi', search }}>Cari & filter <ArrowRight size={14} /></Link>}
        />
        <div style={{ marginTop: 6 }}>
          <TransactionList
            transactions={monthTx}
            pageSize={15}
            emptyText={`Belum ada transaksi di ${MONTHS_ID[period.month - 1]} ${period.year}.`}
            onEdit={p.onEditTransaction}
            onDelete={p.onDeleteTransaction}
            requirePin={p.requirePin}
          />
        </div>
      </Card>

      <Card className="gf-section" aria-labelledby="pockets-title">
        <CardHead
          titleId="pockets-title"
          eyebrow="Kantong Bank Jago"
          title={<>Tabungan & investasi · <Money value={view.liquidData.pockets.reduce((a, x) => a + x.balance, 0)} /></>}
          actions={<Link className="gf-btn gf-btn--sm" to={{ pathname: '/aset', search }}>Semua aset <ArrowRight size={14} /></Link>}
        />
        <div className="gf-grid-4" style={{ marginTop: 16 }}>
          {view.liquidData.pockets.map(x => (
            <div className="gf-pocket" key={x.name}>
              <div className="gf-pocket-name"><span className="gf-dot" style={{ background: x.color }} aria-hidden="true" />{x.name} · {x.ratio}</div>
              <div className="gf-pocket-value"><Money value={x.balance} /></div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
