import { Home, ShoppingBag, Tag, Tv, Utensils, type LucideIcon } from 'lucide-react';
import { usePrivacy } from '../app/PrivacyContext';
import { formatIDR } from '../lib/dataStore';
import type { ChipTone } from '../ui';
import type { BudgetMonth } from '../types/models';

export const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const MONTHS_ID_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// ---------- Uang (ikut mode privasi) ----------
const HIDDEN = '••••••';

/** Nominal rupiah; disembunyikan saat mode privasi aktif. */
export function Money({ value, signed, className, style }: { value: unknown; signed?: '-' | '+'; className?: string; style?: React.CSSProperties }) {
  const { hideValues } = usePrivacy();
  if (hideValues) {
    return <span className={`gf-num ${className || ''}`} style={style} aria-label="nominal disembunyikan">{HIDDEN}</span>;
  }
  return <span className={`gf-num ${className || ''}`} style={style}>{signed === '-' ? '−' : signed === '+' ? '+' : ''}{formatIDR(value)}</span>;
}

export function useMoneyText() {
  const { hideValues } = usePrivacy();
  return (v: unknown) => (hideValues ? HIDDEN : formatIDR(v));
}

// ---------- Kategori pengeluaran ----------
export interface ExpenseGroup {
  key: 'housing_budget' | 'subscriptions_budget' | 'daily_needs_budget' | 'shopping_budget';
  /** Nama kategori persis seperti di tabel categories/transactions. */
  match: string;
  label: string;
  desc: string;
  pct: number;
  tone: ChipTone;
  color: string;
  Icon: LucideIcon;
}

export const EXPENSE_GROUPS: ExpenseGroup[] = [
  { key: 'housing_budget', match: 'Housing (21%)', label: 'Housing', desc: 'Cicilan, sewa, listrik', pct: 21, tone: 'housing', color: 'var(--cat-housing)', Icon: Home },
  { key: 'subscriptions_budget', match: 'Subscriptions (11%)', label: 'Subscriptions', desc: 'Langganan & kuota', pct: 11, tone: 'subs', color: 'var(--cat-subs)', Icon: Tv },
  { key: 'daily_needs_budget', match: 'Daily Needs (Foods, Drinks, Utilities, Supplies, Transportations, etc) (25%)', label: 'Daily Needs', desc: 'Makan, minum, transport', pct: 25, tone: 'daily', color: 'var(--cat-daily)', Icon: Utensils },
  { key: 'shopping_budget', match: 'Shopping (8%)', label: 'Shopping', desc: 'Belanja & hiburan', pct: 8, tone: 'shopping', color: 'var(--cat-shopping)', Icon: ShoppingBag },
];

const OTHER = { label: 'Lainnya', tone: 'other' as ChipTone, color: 'var(--cat-other)', Icon: Tag };

export function categoryInfo(category: string | null | undefined) {
  const c = category || '';
  const g = EXPENSE_GROUPS.find(x => c === x.match) || EXPENSE_GROUPS.find(x => c.includes(x.label));
  return g ? { label: g.label, tone: g.tone, color: g.color, Icon: g.Icon } : { ...OTHER, label: c.split(' (')[0] || OTHER.label };
}

const TONE_VAR: Partial<Record<ChipTone, string>> = { daily: 'daily', subs: 'subs', housing: 'house', shopping: 'shop', other: 'other' };

export function CategoryIcon({ category, size = 18 }: { category: string | null | undefined; size?: number }) {
  const info = categoryInfo(category);
  const v = TONE_VAR[info.tone] || 'other';
  const Icon = info.Icon;
  return (
    <span className="gf-tx-icon" style={{ background: `var(--${v}-bg)`, color: `var(--${v}-ink)` }} aria-hidden="true">
      <Icon size={size} />
    </span>
  );
}

// ---------- Tanggal ----------
const DAY_FMT = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
const TIME_FMT = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });

/** "Hari ini · Jumat, 20 Nov" untuk tanggal YYYY-MM-DD. */
function yesterdayOf(today: string): string {
  const t = new Date(today + 'T00:00:00');
  t.setDate(t.getDate() - 1);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

function dayName(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return DAY_FMT.format(new Date(y, m - 1, d));
}

export function dayLabel(date: string, today: string): string {
  const label = dayName(date);
  if (date === today) return `Hari ini · ${label}`;
  return date === yesterdayOf(today) ? `Kemarin · ${label}` : label;
}

/** Judul daftar pengeluaran satu hari: "hari ini", "kemarin", atau nama hari & tanggal. */
export function daySpendingTitle(date: string, today: string): string {
  if (date === today) return 'Pengeluaran hari ini';
  if (date === yesterdayOf(today)) return 'Pengeluaran kemarin';
  return `Pengeluaran ${dayName(date)}`;
}

export function timeLabel(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : TIME_FMT.format(d).replace(':', '.');
}

export function monthIncome(b: Partial<BudgetMonth> | undefined): number {
  return Number(b?.monthly_salary || 0) + Number(b?.bonus_allowance || 0);
}
