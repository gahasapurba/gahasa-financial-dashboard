import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { budgetTotalOf, savingsAllocatedOf, spentByCategory, sumAmount, totalIncomeOf, transactionsInPeriod } from '../lib/budget';
import { calculateDynamicLiquidAccounts, MONTH_NAMES } from '../lib/dataStore';
import { getDefaultFinancialPeriod, periodFromSearch, periodToSearch, type Period } from '../lib/period';
import { useFinanceQueries } from '../lib/queries';
import type { BudgetMonth } from '../types/models';

/** Periode terpilih disimpan di URL (?tahun=&bulan=) agar Back/Forward & tautan bekerja. */
export function usePeriod(): [Period, (p: Period) => void] {
  const [params, setParams] = useSearchParams();
  // Default dihitung sekali per kunjungan (siklus gajian tanggal 25).
  const [fallback] = useState(() => getDefaultFinancialPeriod());
  const period = periodFromSearch(params, fallback);
  const setPeriod = useCallback(
    (next: Period) => setParams(prev => periodToSearch(prev, next, fallback), { replace: true }),
    [setParams, fallback],
  );
  return [period, setPeriod];
}

/** Semua data & angka turunan yang dipakai halaman-halaman dasbor. */
export function useFinanceView(period: Period, enabled: boolean) {
  const q = useFinanceQueries(period.year, enabled);
  const { transactions, budgetingList, assets, categories, financeProfile, rules } = q;

  const liquidData = useMemo(() => calculateDynamicLiquidAccounts(budgetingList, financeProfile, rules), [budgetingList, financeProfile, rules]);

  // Kategori pengeluaran saja (tanpa Savings/Investasi)
  const expenseCategories = useMemo(() => categories.filter(c => c.type !== 'Savings'), [categories]);
  const nonLiquidAssets = useMemo(() => assets.filter(a => a.category === 'Non-Liquid'), [assets]);
  const totalNetWorth = useMemo(
    () => (liquidData.totalBankJagoLiquid || 0) + nonLiquidAssets.reduce((s, a) => s + Number(a.balance || 0), 0),
    [liquidData, nonLiquidAssets],
  );

  const currentMonthName = MONTH_NAMES[period.month - 1];
  // Jangan jatuh ke Januari: bulan tanpa baris memakai baris kosong bulan terpilih.
  const currentBudget: Partial<BudgetMonth> & { year: number; month: number } = useMemo(
    () => budgetingList.find(b => b.month === period.month)
      || { year: period.year, month: period.month, month_name: currentMonthName },
    [budgetingList, period.month, period.year, currentMonthName],
  );

  const monthTx = useMemo(() => transactionsInPeriod(transactions, period.year, period.month), [transactions, period.year, period.month]);
  const actualSpentTotal = useMemo(() => sumAmount(monthTx), [monthTx]);
  const actualSpentByCategory = useMemo(() => spentByCategory(monthTx), [monthTx]);

  return {
    ...q,
    liquidData,
    expenseCategories,
    nonLiquidAssets,
    totalNetWorth,
    currentMonthName,
    currentBudget,
    actualSpentTotal,
    actualSpentByCategory,
    totalIncome: totalIncomeOf(currentBudget),
    budgetTotal: budgetTotalOf(currentBudget, rules),
    savingsAllocated: savingsAllocatedOf(currentBudget, rules),
  };
}

export type FinanceView = ReturnType<typeof useFinanceView>;
