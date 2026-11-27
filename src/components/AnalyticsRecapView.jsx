import React, { useMemo } from 'react';
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight, 
  PiggyBank, 
  Award, 
  Calendar,
  Sparkles,
  BarChart2,
  PieChart as PieIcon
} from 'lucide-react';
import { formatIDR } from '../lib/dataStore';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

export default function AnalyticsRecapView({ budgetingList,
  pastSavingsTotal = 0, transactions, selectedYear = 2026 }) {
  // Aggregate transactions by month for real actual spending in selectedYear
  const monthlySpendingMap = useMemo(() => {
    const map = {};
    (transactions || []).forEach(tx => {
      const d = new Date(tx.date);
      if (d.getFullYear() === Number(selectedYear)) {
        const m = d.getMonth() + 1;
        map[m] = (map[m] || 0) + Number(tx.amount || 0);
      }
    });
    return map;
  }, [transactions, selectedYear]);

  // Build 12-month analytics dataset
  const chartData = useMemo(() => {
    let runningSavings = Number(pastSavingsTotal || 0); // Tabungan tahun-tahun lalu (settings.finance_profile)

    return (budgetingList || []).map(b => {
      const monthIdx = b.month;
      const monthLabel = MONTH_NAMES[monthIdx - 1] || b.month_name;
      const income = Number(b.monthly_salary || 0) + Number(b.bonus_allowance || 0);
      
      // Rumus Google Sheet: Tabungan & Investasi adalah tepat 35% dari Total Income
      const savings = income > 0
        ? Math.round(income * 0.35)
        : (
            Number(b.general_savings || 0) +
            Number(b.marriage_savings || 0) +
            Number(b.family_savings || 0) +
            Number(b.social_savings || 0) +
            Number(b.emergency_savings || 0) +
            Number(b.investments || 0)
          );

      // Rumus Google Sheet: Budgeted Expenses adalah 65% dari Total Income
      const budgetExpenses = income > 0
        ? Math.round(income * 0.65)
        : (
            Number(b.housing_budget || 0) +
            Number(b.subscriptions_budget || 0) +
            Number(b.daily_needs_budget || 0) +
            Number(b.shopping_budget || 0)
          );

      // Real spending from actual transactions sheet if exists, otherwise budgeted
      const actualExpenses = monthlySpendingMap[monthIdx] !== undefined 
        ? monthlySpendingMap[monthIdx] 
        : (monthIdx <= 6 ? budgetExpenses : 0);

      runningSavings += savings;

      return {
        month: monthLabel,
        fullMonth: b.month_name,
        monthIdx,
        income,
        savings,
        budgetExpenses,
        actualExpenses,
        cumulativeSavings: runningSavings,
        netCashflow: income - actualExpenses - savings
      };
    });
  }, [budgetingList, monthlySpendingMap, pastSavingsTotal]);

  // Highlights & Statistics
  const stats = useMemo(() => {
    let maxIncomeMonth = { month: '-', income: 0 };
    let maxSavingsMonth = { month: '-', savings: 0 };
    let maxSpendingMonth = { month: '-', actualExpenses: 0 };
    let totalYearIncome = 0;
    let totalYearSavings = 0;
    let totalYearSpending = 0;

    chartData.forEach(d => {
      totalYearIncome += d.income;
      totalYearSavings += d.savings;
      totalYearSpending += d.actualExpenses;

      if (d.income > maxIncomeMonth.income) {
        maxIncomeMonth = { month: d.fullMonth, income: d.income };
      }
      if (d.savings > maxSavingsMonth.savings) {
        maxSavingsMonth = { month: d.fullMonth, savings: d.savings };
      }
      if (d.actualExpenses > maxSpendingMonth.actualExpenses) {
        maxSpendingMonth = { month: d.fullMonth, actualExpenses: d.actualExpenses };
      }
    });

    return {
      maxIncomeMonth,
      maxSavingsMonth,
      maxSpendingMonth,
      totalYearIncome,
      totalYearSavings,
      totalYearSpending
    };
  }, [chartData]);

  // Custom Tooltip Formatter
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{ background: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255, 255, 255, 0.15)', padding: '0.85rem', borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' }}>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff', marginBottom: '0.4rem' }}>{label} 2026</div>
          {payload.map((entry, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', fontSize: '0.78rem', marginBottom: '0.2rem' }}>
              <span style={{ color: entry.color }}>{entry.name}:</span>
              <span className="mono-num" style={{ fontWeight: 700, color: '#f8fafc' }}>{formatIDR(entry.value)}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div style={{ marginBottom: '2.5rem', width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      
      {/* 1. Header & Quick Stat Banners */}
      <div className="glass-panel analytics-header-card" style={{ padding: '1.75rem 2rem', marginBottom: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <Sparkles size={16} style={{ color: '#10b981' }} />
              <span style={{ fontSize: '0.85rem', color: '#34d399', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Rangkuman Komparasi Finansial Tahunan
              </span>
            </div>
            <h2 className="analytics-header-title" style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.25 }}>
              Perbandingan Income, Savings & Expenses ({selectedYear})
            </h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              Evaluasi performa arus kas bulanan sepanjang tahun {selectedYear} untuk perencanaan jangka panjang
            </p>
          </div>
        </div>

        {/* Highlight Cards: Bulan Tertinggi */}
        <div className="highlight-cards-grid" style={{ display: 'grid', gap: '1rem' }}>
          
          <div style={{ background: 'rgba(59, 130, 246, 0.06)', padding: '1rem 1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#60a5fa', fontWeight: 600 }}>Pemasukan Tertinggi</span>
              <Award size={16} style={{ color: '#60a5fa' }} />
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {stats.maxIncomeMonth.month}
            </div>
            <div className="mono-num" style={{ fontSize: '0.95rem', fontWeight: 700, color: '#60a5fa', marginTop: '0.2rem' }}>
              {formatIDR(stats.maxIncomeMonth.income)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>Gaji Pokok + Bonus Lembur/THR</div>
          </div>

          <div style={{ background: 'rgba(16, 185, 129, 0.06)', padding: '1rem 1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#34d399', fontWeight: 600 }}>Alokasi Tabungan Terbanyak</span>
              <PiggyBank size={16} style={{ color: '#34d399' }} />
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {stats.maxSavingsMonth.month}
            </div>
            <div className="mono-num" style={{ fontSize: '0.95rem', fontWeight: 700, color: '#34d399', marginTop: '0.2rem' }}>
              {formatIDR(stats.maxSavingsMonth.savings)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>35% Tabungan & Investasi</div>
          </div>

          <div style={{ background: 'rgba(244, 63, 94, 0.06)', padding: '1rem 1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid rgba(244, 63, 94, 0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#fb7185', fontWeight: 600 }}>Pengeluaran Tertinggi</span>
              <ArrowDownRight size={16} style={{ color: '#fb7185' }} />
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {stats.maxSpendingMonth.month}
            </div>
            <div className="mono-num" style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fb7185', marginTop: '0.2rem' }}>
              {formatIDR(stats.maxSpendingMonth.actualExpenses)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>Realisasi Pengeluaran Riil</div>
          </div>

        </div>
      </div>

      {/* 2. Interactive Charts Section */}
      <div className="desktop-grid-2col">
        
        {/* Diagram 1: Bar Chart Perbandingan Income vs Expenses vs Savings */}
        <div className="glass-panel mobile-card-pad" style={{ padding: '1.5rem', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BarChart2 size={18} style={{ color: '#3b82f6' }} />
                Diagram Arus Kas Bulanan ({selectedYear})
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Income (Biru), Tabungan (Hijau), dan Pengeluaran (Merah)
              </p>
            </div>
          </div>

          <div className="chart-outer-scroll">
            <div className="chart-inner-responsive">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                  <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={11} tickLine={false} interval={0} />
                  <YAxis width={38} stroke="var(--text-muted)" fontSize={10} tickFormatter={(val) => `${(val / 1000000).toFixed(0)}M`} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '0.72rem', paddingTop: '0.5rem' }} />
                  <Bar dataKey="income" name="Income" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actualExpenses" name="Pengeluaran" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="savings" name="Tabungan" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Diagram 2: Tren Akumulasi Tabungan Likuid & Net Worth */}
        <div className="glass-panel mobile-card-pad" style={{ padding: '1.5rem', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <TrendingUp size={18} style={{ color: '#10b981' }} />
                Tren Akumulasi Saldo Tabungan ({selectedYear})
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Pertumbuhan kumulatif saldo Bank Jago seiring tabungan 35% tiap bulan
              </p>
            </div>
          </div>

          <div className="chart-outer-scroll">
            <div className="chart-inner-responsive">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="savingsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                  <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={11} tickLine={false} interval={0} />
                  <YAxis width={38} stroke="var(--text-muted)" fontSize={10} tickFormatter={(val) => `${(val / 1000000).toFixed(0)}M`} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '0.72rem', paddingTop: '0.5rem' }} />
                  <Area type="monotone" dataKey="cumulativeSavings" name="Akumulasi Saldo Likuid" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#savingsGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

      </div>

      {/* 3. Comprehensive 12-Month Table Recap (Sesuai Tab Snapshot di GSheet) */}
      <div className="glass-panel mobile-card-pad" style={{ padding: '1.5rem', marginTop: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Tabel Rekapitulasi Tahunan Lengkap (12 Bulan)
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Ringkasan perbandingan Total Income, Alokasi Tabungan, dan Pengeluaran Riil
            </p>
          </div>
          <span className="badge badge-emerald">Tahun Buku {selectedYear}</span>
        </div>

        <div className="recap-table-container">
          <table className="recap-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <th style={{ padding: '0.75rem 0.85rem' }}>Bulan</th>
                <th style={{ padding: '0.75rem 0.85rem', textAlign: 'right' }}>Total Income</th>
                <th style={{ padding: '0.75rem 0.85rem', textAlign: 'right' }}>Tabungan (35%)</th>
                <th style={{ padding: '0.75rem 0.85rem', textAlign: 'right' }}>Pengeluaran Riil</th>
                <th style={{ padding: '0.75rem 0.85rem', textAlign: 'right' }}>Budget Limit</th>
                <th style={{ padding: '0.75rem 0.85rem', textAlign: 'right' }}>Surplus / Defisit</th>
              </tr>
            </thead>
            <tbody>
              {chartData.map((row) => {
                const diff = row.budgetExpenses - row.actualExpenses;
                const isOver = diff < 0;

                return (
                  <tr 
                    key={row.month}
                    style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}
                  >
                    <td style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {row.fullMonth}
                    </td>
                    <td className="mono-num" style={{ padding: '0.75rem 0.85rem', textAlign: 'right', fontWeight: 700, color: '#60a5fa' }}>
                      {formatIDR(row.income)}
                    </td>
                    <td className="mono-num" style={{ padding: '0.75rem 0.85rem', textAlign: 'right', fontWeight: 700, color: '#34d399' }}>
                      {formatIDR(row.savings)}
                    </td>
                    <td className="mono-num" style={{ padding: '0.75rem 0.85rem', textAlign: 'right', fontWeight: 700, color: row.actualExpenses > 0 ? '#f43f5e' : 'var(--text-muted)' }}>
                      {row.actualExpenses > 0 ? formatIDR(row.actualExpenses) : '-'}
                    </td>
                    <td className="mono-num" style={{ padding: '0.75rem 0.85rem', textAlign: 'right', color: 'var(--text-muted)' }}>
                      {formatIDR(row.budgetExpenses)}
                    </td>
                    <td className="mono-num" style={{ padding: '0.75rem 0.85rem', textAlign: 'right', fontWeight: 700, color: isOver ? '#ef4444' : '#10b981' }}>
                      {row.actualExpenses > 0 ? (isOver ? `Over ${formatIDR(Math.abs(diff))}` : `Sisa +${formatIDR(diff)}`) : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: '2px solid rgba(255, 255, 255, 0.1)', background: 'rgba(255, 255, 255, 0.02)', fontWeight: 800 }}>
                <td style={{ padding: '0.85rem', color: '#fff' }}>TOTAL {selectedYear}</td>
                <td className="mono-num" style={{ padding: '0.85rem', textAlign: 'right', color: '#60a5fa', fontSize: '0.9rem' }}>
                  {formatIDR(stats.totalYearIncome)}
                </td>
                <td className="mono-num" style={{ padding: '0.85rem', textAlign: 'right', color: '#34d399', fontSize: '0.9rem' }}>
                  {formatIDR(stats.totalYearSavings)}
                </td>
                <td className="mono-num" style={{ padding: '0.85rem', textAlign: 'right', color: '#f43f5e', fontSize: '0.9rem' }}>
                  {formatIDR(stats.totalYearSpending)}
                </td>
                <td className="mono-num" style={{ padding: '0.85rem', textAlign: 'right', color: 'var(--text-muted)' }}>
                  -
                </td>
                <td className="mono-num" style={{ padding: '0.85rem', textAlign: 'right', color: '#34d399', fontSize: '0.9rem' }}>
                  -
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

    </div>
  );
}
