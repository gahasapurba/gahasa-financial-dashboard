import { QueryClient, useMutation, useQueries, useQueryClient } from '@tanstack/react-query';
import {
  addRecurringRule, addTransaction, addTransactionsBatch, deleteRecurringRule, deleteTransaction, generateRecurring, getAllocationRules, getRecurringRules, updateRecurringRule, getAssets, getBudgeting, getCategories, saveAllocationRules,
  getFinanceProfile, getTransactions, updateAsset, updateMonthlyBudget, updateTransaction,
} from './dataStore';
import { DEFAULT_RULES, type AllocationRules } from './allocation';
import type { RecurringInput, RecurringRule } from '../types/models';
import type { Asset, BudgetMonth, BudgetUpdate, Category, FinanceProfile, Transaction, TransactionInput } from '../types/models';

/**
 * Data server lewat TanStack Query.
 * - Satu query per tabel; budget per tahun.
 * - Hanya aktif setelah login (RLS menolak tanpa sesi pemilik).
 * - Mutasi memperbarui cache langsung dari baris yang dikembalikan database,
 *   jadi layar selalu menampilkan apa yang benar-benar tersimpan.
 */

export const queryKeys = {
  transactions: ['transactions'] as const,
  budgeting: (year: number) => ['budgeting', year] as const,
  assets: ['assets'] as const,
  categories: ['categories'] as const,
  financeProfile: ['settings', 'finance_profile'] as const,
  allocationRules: ['settings', 'allocation_rules'] as const,
  recurring: ['recurring_transactions'] as const,
};

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        retry: 1,
        refetchOnWindowFocus: true,
      },
    },
  });
}

export function useFinanceQueries(year: number, enabled: boolean) {
  const results = useQueries({
    queries: [
      { queryKey: queryKeys.transactions, queryFn: getTransactions, enabled },
      { queryKey: queryKeys.budgeting(year), queryFn: () => getBudgeting(year), enabled },
      { queryKey: queryKeys.assets, queryFn: getAssets, enabled },
      { queryKey: queryKeys.categories, queryFn: getCategories, enabled },
      { queryKey: queryKeys.financeProfile, queryFn: getFinanceProfile, enabled },
      { queryKey: queryKeys.allocationRules, queryFn: getAllocationRules, enabled },
      { queryKey: queryKeys.recurring, queryFn: getRecurringRules, enabled },
    ],
  });
  const [tx, bud, assets, cats, profile, rules, recurring] = results;
  const firstError = results.find(r => r.error)?.error as Error | undefined;
  return {
    transactions: (tx.data || []) as Transaction[],
    budgetingList: (bud.data || []) as BudgetMonth[],
    assets: (assets.data || []) as Asset[],
    categories: (cats.data || []) as Category[],
    financeProfile: (profile.data ?? null) as FinanceProfile | null,
    rules: (rules.data ?? DEFAULT_RULES) as AllocationRules,
    recurring: (recurring.data || []) as RecurringRule[],
    isConnected: enabled && results.every(r => r.isSuccess) && !firstError,
    error: firstError || null,
    refetchAll: () => Promise.all(results.map(r => r.refetch())),
  };
}

// ---- Mutasi ----------------------------------------------------------------

export function useTransactionMutations() {
  const qc = useQueryClient();
  const setTx = (fn: (prev: Transaction[]) => Transaction[]) =>
    qc.setQueryData<Transaction[]>(queryKeys.transactions, prev => fn(prev || []));

  const add = useMutation({
    mutationFn: (tx: TransactionInput) => addTransaction(tx),
    onSuccess: saved => setTx(prev => [saved, ...prev]),
  });
  const addBatch = useMutation({
    mutationFn: (list: TransactionInput[]) => addTransactionsBatch(list),
    onSuccess: saved => setTx(prev => [...saved, ...prev]),
  });
  const update = useMutation({
    mutationFn: ({ id, fields }: { id: string; fields: Partial<TransactionInput> }) => updateTransaction(id, fields),
    onSuccess: (updated, { id }) => setTx(prev => prev.map(t => (t.id === id ? { ...t, ...updated } : t))),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: (_r, id) => setTx(prev => prev.filter(t => t.id !== id)),
  });
  return { add, addBatch, update, remove };
}

export function useSaveBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ year, month, update }: { year: number; month: number; update: BudgetUpdate }) =>
      updateMonthlyBudget(year, month, update),
    onSuccess: ({ row }, { year, month, update }) => {
      const saved = (row || { year, month, ...update }) as BudgetMonth;
      qc.setQueryData<BudgetMonth[]>(queryKeys.budgeting(year), prev => {
        const list = prev || [];
        return list.some(b => b.year === year && b.month === month)
          ? list.map(b => (b.year === year && b.month === month ? { ...b, ...saved } : b))
          : [...list, saved].sort((a, b) => a.month - b.month);
      });
    },
  });
}

export function useUpdateAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name, balance, notes }: { name: string; balance: number; notes: string | null }) => updateAsset(name, balance, notes),
    onSuccess: (_r, { name, balance, notes }) =>
      qc.setQueryData<Asset[]>(queryKeys.assets, prev => (prev || []).map(a => (a.name === name ? { ...a, balance, notes } : a))),
  });
}

export function useSaveAllocationRules() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rules: AllocationRules) => saveAllocationRules(rules),
    onSuccess: (saved) => qc.setQueryData(queryKeys.allocationRules, saved),
  });
}

export function useRecurringMutations() {
  const qc = useQueryClient();
  const set = (fn: (prev: RecurringRule[]) => RecurringRule[]) => qc.setQueryData<RecurringRule[]>(queryKeys.recurring, prev => fn(prev || []));
  return {
    add: useMutation({ mutationFn: (r: RecurringInput) => addRecurringRule(r), onSuccess: saved => set(prev => [...prev, saved]) }),
    update: useMutation({
      mutationFn: ({ id, fields }: { id: string; fields: Partial<RecurringInput> }) => updateRecurringRule(id, fields),
      onSuccess: saved => set(prev => prev.map(r => (r.id === saved.id ? saved : r))),
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteRecurringRule(id), onSuccess: (_r, id) => set(prev => prev.filter(r => r.id !== id)) }),
  };
}

/** Jalankan pembuat transaksi berulang; bila ada yang baru, muat ulang transaksi & aturan. */
export function useGenerateRecurring() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (today: string) => generateRecurring(today),
    onSuccess: async (n) => {
      await qc.invalidateQueries({ queryKey: queryKeys.recurring });
      if (n > 0) await qc.invalidateQueries({ queryKey: queryKeys.transactions });
    },
  });
}
