import { lazy, Suspense, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import TransactionFormDialog from './features/transactions/TransactionFormDialog';
import GeminiChatSyncModal from './components/GeminiChatSyncModal';
import ConnectionDialog from './features/system/ConnectionDialog';
import LockScreen from './features/security/LockScreen';
import AppHeader from './components/layout/AppHeader';
import { DesktopTabs, MobileNav } from './components/layout/AppNavigation';
import { AuthProvider, useAuth } from './app/AuthContext';
import { usePrivacy } from './app/PrivacyContext';
import { useFinanceView, usePeriod } from './app/useFinanceView';
import { useSaveBudget, useTransactionMutations, useUpdateAsset } from './lib/queries';
import { AssetsPage, BudgetPage, DashboardPage, TransactionsPage, type PageProps } from './pages/pages';
import type { Transaction, TransactionInput } from './types/models';
import { Alert, Button } from './ui';

// Diagram memakai Recharts (besar) → dimuat terpisah saat halaman dibuka.
const AnalyticsPage = lazy(() => import('./features/analytics/AnalyticsPage'));

export default function App() {
  const privacy = usePrivacy();
  return (
    <AuthProvider onLocked={privacy.hide}>
      <Shell />
    </AuthProvider>
  );
}

function Shell() {
  const { isLocked, checking, unlock, lock } = useAuth();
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
    onPeriodChange: setPeriod,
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

  // Terkunci: hanya layar masuk yang dirender (kerangka dasbor tidak terekspos).
  if (checking) return <div className="gf-lock" aria-busy="true" aria-label="Memeriksa sesi"><span className="gf-spin" style={{ width: 28, height: 28, color: 'var(--accent)' }} /></div>;
  if (isLocked) return <LockScreen open onUnlock={unlock} />;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <a href="#konten" className="gf-skip">Lewati ke konten</a>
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

      <main id="konten" className="gf-main gf-container" tabIndex={-1}>
        {loadError && !isLocked && (
          <div style={{ marginBottom: 20 }}>
            <Alert tone="danger" action={<Button size="sm" onClick={() => view.refetchAll()}>Coba lagi</Button>}>{loadError}</Alert>
          </div>
        )}

        <Routes>
          <Route path="/" element={<DashboardPage {...pageProps} />} />
          <Route path="/diagram" element={<Suspense fallback={<div className="gf-skel" style={{ height: 420 }} aria-label="Memuat diagram" />}><AnalyticsPage {...pageProps} /></Suspense>} />
          <Route path="/transaksi" element={<TransactionsPage {...pageProps} />} />
          <Route path="/budget" element={<BudgetPage {...pageProps} />} />
          <Route path="/aset" element={<AssetsPage {...pageProps} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <MobileNav onOpenAdd={() => setIsAddModalOpen(true)} onOpenAiChat={() => setIsGeminiModalOpen(true)} onOpenDb={() => setIsDbModalOpen(true)} />

      <TransactionFormDialog
        open={isAddModalOpen}
        onClose={() => { setIsAddModalOpen(false); setEditingTx(null); }}
        onAdd={(tx) => txMutations.add.mutateAsync(tx)}
        onUpdate={(id, fields) => txMutations.update.mutateAsync({ id, fields })}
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

      <ConnectionDialog
        open={isDbModalOpen}
        onClose={() => setIsDbModalOpen(false)}
        isConnected={view.isConnected}
        onRefresh={view.refetchAll}
        transactionCount={view.transactions.length}
      />

    </div>
  );
}
