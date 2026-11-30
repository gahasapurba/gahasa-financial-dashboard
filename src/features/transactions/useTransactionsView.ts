import { useEffect, useMemo, useState } from 'react';
import { useToast } from '../../app/ToastContext';
import { formatIDR } from '../../lib/dataStore';
import {
  availableAccountsOf, categoryBadgeClass, countActiveFilters, dateBoundsFor, DEFAULT_SORT, filterAndSortTransactions,
  nextSortRules, removeSortRule as removeRule, shortCategoryName, toggleSortOrder as toggleOrder,
  type AmountRange, type MonthScope, type SortField, type SortRule, type YearScope,
} from '../../lib/transactionFilters';
import type { Category, Transaction } from '../../types/models';

export interface TransactionsViewProps {
  transactions: Transaction[];
  onAddClick: () => void;
  onEditTransaction?: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
  selectedMonth?: MonthScope;
  selectedYear?: YearScope;
  categories: Category[];
  hideValues?: boolean;
  onRequirePin?: (action: () => void) => void;
}

const ITEMS_PER_PAGE = 20;

/** State, filter, sort, paginasi, dan hapus untuk Spending Tracker. */
export function useTransactionsView({
  transactions, onAddClick, onEditTransaction, onDeleteTransaction, selectedMonth, selectedYear, categories,
  hideValues = false, onRequirePin,
}: TransactionsViewProps) {
  const notify = useToast();
  const displayVal = (amount: unknown) => (hideValues ? '••••••••' : formatIDR(amount));

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]); // kosong = semua
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]); // kosong = semua
  const [amountRange, setAmountRange] = useState<AmountRange>('ALL');
  const [startDate, setStartDate] = useState(''); // YYYY-MM-DD
  const [endDate, setEndDate] = useState('');
  // Multi-sort: index 0 = prioritas 1, dst.
  const [sortRules, setSortRules] = useState<SortRule[]>(DEFAULT_SORT);
  const [currentPage, setCurrentPage] = useState(1);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const itemsPerPage = ITEMS_PER_PAGE;

  // Modal konfirmasi hapus & modal sukses dihapus
  const [txToDelete, setTxToDelete] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletedSuccessTx, setDeletedSuccessTx] = useState<Transaction | null>(null);

  const handleEditClick = (tx: Transaction) => {
    if (hideValues && onRequirePin) onRequirePin(() => onEditTransaction?.(tx));
    else onEditTransaction?.(tx);
  };

  const handleDeleteClick = (tx: Transaction) => {
    if (hideValues && onRequirePin) onRequirePin(() => setTxToDelete(tx));
    else setTxToDelete(tx);
  };

  const confirmDelete = async () => {
    if (!txToDelete) return;
    const target = { ...txToDelete };
    setIsDeleting(true);
    try {
      await onDeleteTransaction(target.id);
      setTxToDelete(null);
      setDeletedSuccessTx(target);
    } catch (err) {
      console.error('Gagal menghapus transaksi:', err);
      notify((err as Error)?.message || 'Gagal menghapus transaksi.');
    } finally {
      setIsDeleting(false);
    }
  };

  const dateBounds = useMemo(() => dateBoundsFor(selectedMonth, selectedYear), [selectedMonth, selectedYear]);

  // Reset rentang tanggal bila bulan berganti dan tanggal di luar bulan baru.
  useEffect(() => {
    if (!dateBounds.isMonthRestricted) return;
    if (startDate && (startDate < dateBounds.min || startDate > dateBounds.max)) setStartDate('');
    if (endDate && (endDate < dateBounds.min || endDate > dateBounds.max)) setEndDate('');
  }, [dateBounds, startDate, endDate]);

  const availableAccounts = useMemo(() => availableAccountsOf(transactions), [transactions]);

  const toggleCategory = (name: string) => {
    setSelectedCategories(prev => (prev.includes(name) ? prev.filter(c => c !== name) : [...prev, name]));
    setCurrentPage(1);
  };
  const toggleAccount = (name: string) => {
    setSelectedAccounts(prev => (prev.includes(name) ? prev.filter(a => a !== name) : [...prev, name]));
    setCurrentPage(1);
  };
  const clearAllFilters = () => {
    setSelectedCategories([]);
    setSelectedAccounts([]);
    setAmountRange('ALL');
    setStartDate('');
    setEndDate('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const filters = { selectedYear, selectedMonth, startDate, endDate, selectedCategories, selectedAccounts, amountRange, searchQuery };
  const activeFilterCount = countActiveFilters(filters);

  const handleSort = (field: SortField, isMulti = false) => { setSortRules(prev => nextSortRules(prev, field, isMulti)); setCurrentPage(1); };
  const removeSortRule = (field: SortField) => { setSortRules(prev => removeRule(prev, field)); setCurrentPage(1); };
  const toggleSortOrder = (field: SortField) => { setSortRules(prev => toggleOrder(prev, field)); setCurrentPage(1); };

  const filteredTransactions = useMemo(
    () => filterAndSortTransactions(transactions, filters, sortRules),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [transactions, selectedMonth, selectedCategories, selectedAccounts, amountRange, startDate, endDate, searchQuery, sortRules, selectedYear],
  );
  const totalFilteredAmount = useMemo(() => filteredTransactions.reduce((s, t) => s + Number(t.amount || 0), 0), [filteredTransactions]);
  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage) || 1;
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredTransactions.slice(start, start + itemsPerPage);
  }, [filteredTransactions, currentPage, itemsPerPage]);

  return {
    transactions, onAddClick, onEditTransaction, categories, hideValues, selectedMonth, selectedYear, displayVal,
    searchQuery, setSearchQuery, selectedCategories, setSelectedCategories, selectedAccounts, setSelectedAccounts,
    amountRange, setAmountRange, startDate, setStartDate, endDate, setEndDate, sortRules, setSortRules,
    currentPage, setCurrentPage, isFilterPanelOpen, setIsFilterPanelOpen, itemsPerPage,
    txToDelete, setTxToDelete, isDeleting, deletedSuccessTx, setDeletedSuccessTx,
    handleEditClick, handleDeleteClick, confirmDelete, dateBounds, availableAccounts,
    toggleCategory, toggleAccount, clearAllFilters, activeFilterCount, handleSort, removeSortRule, toggleSortOrder,
    filteredTransactions, totalFilteredAmount, totalPages, paginatedTransactions,
    getCategoryBadgeClass: categoryBadgeClass, getShortCatName: shortCategoryName,
  };
}

export type TransactionsViewState = ReturnType<typeof useTransactionsView>;
