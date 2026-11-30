import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import AddTransactionModal from './components/AddTransactionModal';
import GeminiChatSyncModal from './components/GeminiChatSyncModal';
import SupabaseModal from './components/SupabaseModal';
import AuthLockModal from './components/AuthLockModal';
import AppHeader from './components/layout/AppHeader';
import { DesktopTabs, MobileNav } from './components/layout/AppNavigation';
import { AuthProvider, useAuth } from './app/AuthContext';
import { usePrivacy } from './app/PrivacyContext';
import { useFinanceView, usePeriod } from './app/useFinanceView';
import { useSaveBudget, useTransactionMutations, useUpdateAsset } from './lib/queries';
import { AnalyticsPage, AssetsPage, BudgetPage, DashboardPage, TransactionsPage, type PageProps } from './pages/pages';
import type { Transaction, TransactionInput } from './types/models';

export default function App() {
  const privacy = usePrivacy();
  return (
    <AuthProvider onLocked={privacy.hide}>
      <Shell />
    </AuthProvider>
  );
}

function Shell() {
  const { isLocked, unlock, lock } = useAuth();
  const { hideValues, requirePin } = usePrivacy();
  const [period, setPeriod] = usePeriod();
  const view = useFinanceView(period, !isLocked);

  const txMutations = useTransactionMutations();
  const saveBudget = useSaveBudget();
  const updateAsset = useUpdateAsset();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState(false);
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);

  const pageProps: PageProps = {
    view,
    period,
    hideValues,
    requirePin,
    onAddClick: () => setIsAddModalOpen(true),
    onEditTransaction: (tx) => { setEditingTx(tx); setIsAddModalOpen(true); },
    onDeleteTransaction: (id) => txMutations.remove.mutateAsync(id),
    // Melempar error bila database menolak; BudgetView menampilkannya.
    onSaveBudget: async (year, month, update) => {
      const { notesSkipped } = await saveBudget.mutateAsync({ year, month, update });
      return { notesSkipped };
    },
    onUpdateAsset: (name, balance, notes) => updateAsset.mutateAsync({ name, balance, notes }),
  };

  const loadError = view.error?.message;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <AppHeader
        period={period}
        onPeriodChange={setPeriod}
        isConnected={view.isConnected}
        onLock={lock}
        onOpenDb={() => setIsDbModalOpen(true)}
        onOpenAiChat={() => setIsGeminiModalOpen(true)}
        onOpenAdd={() => setIsAddModalOpen(true)}
      />

      <DesktopTabs transactionCount={view.transactions.length} />

      <main className="container" style={{ flex: 1, marginTop: '1rem' }}>
        {loadError && !isLocked && (
          <div role="alert" style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', color: '#fca5a5', fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span>{loadError}</span>
            <button className="btn btn-secondary" onClick={() => view.refetchAll()} style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Coba lagi</button>
          </div>
        )}

        <Routes>
          <Route path="/" element={<DashboardPage {...pageProps} />} />
          <Route path="/diagram" element={<AnalyticsPage {...pageProps} />} />
          <Route path="/transaksi" element={<TransactionsPage {...pageProps} />} />
          <Route path="/budget" element={<BudgetPage {...pageProps} />} />
          <Route path="/aset" element={<AssetsPage {...pageProps} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <MobileNav />

      <AddTransactionModal
        isOpen={isAddModalOpen}
        onClose={() => { setIsAddModalOpen(false); setEditingTx(null); }}
        onAdd={(tx: TransactionInput) => txMutations.add.mutateAsync(tx)}
        onUpdate={async (id: string, fields: Partial<TransactionInput>) => {
          const updated = await txMutations.update.mutateAsync({ id, fields });
          setEditingTx(null);
          return updated;
        }}
        initialData={editingTx}
        categories={view.expenseCategories}
        transactions={view.transactions}
      />

      <GeminiChatSyncModal
        isOpen={isGeminiModalOpen}
        onClose={() => setIsGeminiModalOpen(false)}
        onBatchAdd={(list: TransactionInput[]) => txMutations.addBatch.mutateAsync(list)}
        categories={view.expenseCategories}
        transactions={view.transactions}
      />

      <SupabaseModal
        isOpen={isDbModalOpen}
        onClose={() => setIsDbModalOpen(false)}
        isConnected={view.isConnected}
        onCheckAgain={view.refetchAll}
        transactionCount={view.transactions.length}
      />

      <AuthLockModal isOpen={isLocked} onUnlock={unlock} />
    </div>
  );
}
