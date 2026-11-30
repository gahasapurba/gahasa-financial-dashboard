import TxHeaderBar from './transactions/TxHeaderBar';
import TxToolbar from './transactions/TxToolbar';
import TxFilterDrawer from './transactions/TxFilterDrawer';
import TxActiveFilters from './transactions/TxActiveFilters';
import TxSortChips from './transactions/TxSortChips';
import TxMobileCards from './transactions/TxMobileCards';
import TxDesktopTable from './transactions/TxDesktopTable';
import TxPagination from './transactions/TxPagination';
import TxDeleteConfirm from './transactions/TxDeleteConfirm';
import TxDeletedSuccess from './transactions/TxDeletedSuccess';
import { useTransactionsView, type TransactionsViewProps } from './transactions/useTransactionsView';

/**
 * Spending Tracker: daftar transaksi dengan pencarian, multi-filter,
 * multi-sort, paginasi, edit & hapus. Logika di useTransactionsView dan
 * lib/transactionFilters; tampilan di folder transactions/.
 */
export default function TransactionsView(props: TransactionsViewProps) {
  const tv = useTransactionsView(props);
  return (
    <div className="glass-panel" style={{ padding: '1.25rem', marginBottom: '2rem' }}>
      <TxHeaderBar tv={tv} />
      <TxToolbar tv={tv} />
      <TxFilterDrawer tv={tv} />
      <TxActiveFilters tv={tv} />
      <TxSortChips tv={tv} />
      <TxMobileCards tv={tv} />
      <TxDesktopTable tv={tv} />
      <TxPagination tv={tv} />
      <TxDeleteConfirm tv={tv} />
      <TxDeletedSuccess tv={tv} />
    </div>
  );
}
