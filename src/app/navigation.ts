import { BarChart3, Landmark, LineChart, Receipt, Target, type LucideIcon } from 'lucide-react';

export interface TabDef {
  id: 'DASHBOARD' | 'ANALYTICS' | 'TRANSACTIONS' | 'BUDGET' | 'ASSETS';
  path: string;
  label: string;
  mobileLabel: string;
  Icon: LucideIcon;
}

/** Halaman aplikasi. */
export const TABS: TabDef[] = [
  { id: 'DASHBOARD', path: '/', label: 'Ringkasan', mobileLabel: 'Ringkasan', Icon: BarChart3 },
  { id: 'ANALYTICS', path: '/diagram', label: 'Diagram Tahunan', mobileLabel: 'Diagram', Icon: LineChart },
  { id: 'TRANSACTIONS', path: '/transaksi', label: 'Transaksi', mobileLabel: 'Transaksi', Icon: Receipt },
  { id: 'BUDGET', path: '/budget', label: 'Budget & Tabungan', mobileLabel: 'Budget', Icon: Target },
  { id: 'ASSETS', path: '/aset', label: 'Aset & Pensiun', mobileLabel: 'Aset', Icon: Landmark },
];
