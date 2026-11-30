import type { FinanceView } from '../app/useFinanceView';
import type { Period } from '../lib/period';
import type { BudgetUpdate, Transaction } from '../types/models';

export interface PageProps {
  view: FinanceView;
  period: Period;
  onPeriodChange: (p: Period) => void;
  hideValues: boolean;
  requirePin: (action: () => void) => void;
  onAddClick: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
  onSaveBudget: (year: number, month: number, update: BudgetUpdate) => Promise<{ notesSkipped: boolean }>;
  onUpdateAsset: (name: string, balance: number, notes: string | null) => Promise<void>;
}

export { default as DashboardPage } from '../features/dashboard/DashboardPage';
export { default as TransactionsPage } from '../features/transactions/TransactionsPage';
export { default as BudgetPage } from '../features/budget/BudgetPage';
export { default as AssetsPage } from '../features/assets/AssetsPage';
