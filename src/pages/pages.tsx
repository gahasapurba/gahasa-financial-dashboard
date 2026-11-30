import SummaryCards from '../components/SummaryCards';
import BudgetView from '../components/BudgetView';
import TransactionsView from '../components/TransactionsView';
import AnalyticsRecapView from '../components/AnalyticsRecapView';
import AssetsView from '../components/AssetsView';
import type { FinanceView } from '../app/useFinanceView';
import type { Period } from '../lib/period';
import type { BudgetUpdate, Transaction } from '../types/models';

export interface PageProps {
  view: FinanceView;
  period: Period;
  hideValues: boolean;
  requirePin: (action: () => void) => void;
  onAddClick: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
  onSaveBudget: (year: number, month: number, update: BudgetUpdate) => Promise<{ notesSkipped: boolean }>;
  onUpdateAsset: (name: string, balance: number, notes: string | null) => Promise<void>;
}

function Summary({ view, hideValues }: Pick<PageProps, 'view' | 'hideValues'>) {
  return (
    <SummaryCards
      currentMonthName={view.currentMonthName}
      income={view.totalIncome}
      budgetTotal={view.budgetTotal}
      actualSpent={view.actualSpentTotal}
      savingsAllocated={view.savingsAllocated}
      netWorth={view.totalNetWorth}
      assetTarget={view.liquidData.netWorthTarget}
      hideValues={hideValues}
    />
  );
}

function Budget(p: PageProps) {
  return (
    <BudgetView
      currentBudget={p.view.currentBudget}
      actualSpentByCategory={p.view.actualSpentByCategory}
      onSaveBudget={p.onSaveBudget}
      monthName={`${p.view.currentMonthName} ${p.period.year}`}
      hideValues={p.hideValues}
      onRequirePin={p.requirePin}
    />
  );
}

function Transactions(p: PageProps & { scope: 'MONTH' | 'ALL' }) {
  return (
    <TransactionsView
      transactions={p.view.transactions}
      onAddClick={p.onAddClick}
      onEditTransaction={p.onEditTransaction}
      onDeleteTransaction={p.onDeleteTransaction}
      selectedMonth={p.scope === 'ALL' ? 'ALL' : p.period.month}
      selectedYear={p.scope === 'ALL' ? 'ALL' : p.period.year}
      categories={p.view.expenseCategories}
      hideValues={p.hideValues}
      onRequirePin={p.requirePin}
    />
  );
}

export function DashboardPage(p: PageProps) {
  return (
    <>
      <Summary view={p.view} hideValues={p.hideValues} />
      <div>
        <Budget {...p} />
        <Transactions {...p} scope="MONTH" />
      </div>
    </>
  );
}

export function AnalyticsPage(p: PageProps) {
  return (
    <>
      <Summary view={p.view} hideValues={p.hideValues} />
      <AnalyticsRecapView
        budgetingList={p.view.budgetingList}
        pastSavingsTotal={p.view.liquidData.pastSavingsTotal}
        transactions={p.view.transactions}
        selectedYear={p.period.year}
      />
    </>
  );
}

/** Spending Tracker: semua tahun & rentang tanggal bebas. */
export function TransactionsPage(p: PageProps) {
  return <Transactions {...p} scope="ALL" />;
}

export function BudgetPage(p: PageProps) {
  return <Budget {...p} />;
}

export function AssetsPage(p: PageProps) {
  return (
    <AssetsView
      liquidData={p.view.liquidData}
      nonLiquidAssets={p.view.nonLiquidAssets}
      onUpdateAsset={p.onUpdateAsset}
      hideValues={p.hideValues}
      onRequirePin={p.requirePin}
    />
  );
}
