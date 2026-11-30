import type { Database } from './database';

type Tables = Database['public']['Tables'];

export type Transaction = Tables['transactions']['Row'];
export type TransactionInput = Omit<Tables['transactions']['Insert'], 'id' | 'year' | 'month'>;
export type BudgetRow = Tables['budgeting']['Row'];
export type Asset = Tables['assets']['Row'];
export type Category = Tables['categories']['Row'];
export type RecurringRule = Tables['recurring_transactions']['Row'];
export type RecurringInput = Omit<Tables['recurring_transactions']['Insert'], 'id' | 'created_at' | 'updated_at' | 'last_generated_month'>;

/** Baris budget yang ditampilkan: baris DB, atau template kosong untuk bulan yang belum punya baris. */
export type BudgetMonth = Omit<BudgetRow, 'id' | 'created_at' | 'updated_at' | 'total_income'> & {
  id?: string;
  created_at?: string | null;
  updated_at?: string | null;
  total_income?: number | null;
};

/** Field budget yang boleh diubah dari form "Ubah Income". */
export type BudgetUpdate = Partial<Omit<BudgetRow, 'id' | 'year' | 'month' | 'month_name' | 'total_income' | 'created_at' | 'updated_at'>>;

/** settings.finance_profile — angka statis yang dulu ditulis langsung di kode. */
export interface FinanceProfile {
  past_savings_by_year?: Record<string, number>;
  current_year_savings_total?: number;
  pocket_baseline?: Partial<Record<'general' | 'marriage' | 'family' | 'social' | 'emergency' | 'emas' | 'saham', number>>;
  net_worth_target?: number;
}

export interface SavingsPocket {
  name: string;
  balance: number;
  ratio: string;
  notes: string;
  color: string;
  isInvestment?: boolean;
}

export interface LiquidAccounts {
  totalBankJagoLiquid: number;
  pastSavingsTotal: number;
  pastSavingsByYear: Record<string, number>;
  currentYearSavingsTotal: number;
  netWorthTarget: number;
  pockets: SavingsPocket[];
}
