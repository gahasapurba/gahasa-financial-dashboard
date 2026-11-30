import { BarChart3, Landmark, LineChart, Receipt, Target, type LucideIcon } from 'lucide-react';

export interface TabDef {
  id: 'DASHBOARD' | 'ANALYTICS' | 'TRANSACTIONS' | 'BUDGET' | 'ASSETS';
  path: string;
  label: string;
  mobileLabel: string;
  Icon: LucideIcon;
}

/** Halaman aplikasi. Path baru; tab lama (state) kini punya URL sendiri. */
export const TABS: TabDef[] = [
  { id: 'DASHBOARD', path: '/', label: 'Dashboard Ringkasan', mobileLabel: 'Dashboard', Icon: BarChart3 },
  { id: 'ANALYTICS', path: '/diagram', label: 'Rangkuman & Diagram Tahunan', mobileLabel: 'Diagram', Icon: LineChart },
  { id: 'TRANSACTIONS', path: '/transaksi', label: 'Spending Tracker', mobileLabel: 'Spending', Icon: Receipt },
  { id: 'BUDGET', path: '/budget', label: 'Budgeting & Tabungan', mobileLabel: 'Budget', Icon: Target },
  { id: 'ASSETS', path: '/aset', label: 'Portofolio Aset & Pensiun', mobileLabel: 'Aset', Icon: Landmark },
];
