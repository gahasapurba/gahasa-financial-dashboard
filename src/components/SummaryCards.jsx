import React from 'react';
import { 
  Wallet, 
  ArrowUpRight, 
  ArrowDownRight, 
  PiggyBank, 
  Target
} from 'lucide-react';
import { formatIDR } from '../lib/dataStore';

export default function SummaryCards({ 
  currentMonthName, 
  income, 
  budgetTotal, 
  actualSpent, 
  savingsAllocated, 
  netWorth,
  assetTarget,
  hideValues = false
}) {
  const remainingBudget = budgetTotal - actualSpent;
  const assetProgress = assetTarget > 0 ? ((netWorth / assetTarget) * 100).toFixed(1) : 0;

  const displayVal = (amt) => (hideValues ? '••••••••' : formatIDR(amt));

  return (
    <div className="kpi-cards-grid">
      
      {/* 1. Total Net Worth */}
      <div className="glass-panel" style={{ padding: '1.5rem', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-10px', right: '-10px', width: '90px', height: '90px', background: 'radial-gradient(circle, rgba(16, 185, 129, 0.15) 0%, transparent 70%)', pointerEvents: 'none' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Net Worth (Aset)</span>
          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
            <Wallet size={18} />
          </div>
        </div>
        <div className="mono-num" style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.45rem', letterSpacing: '-0.02em', wordBreak: 'break-word' }}>
          {displayVal(netWorth)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          <Target size={14} style={{ color: '#10b981' }} />
          <span>Target: <strong style={{ color: 'var(--text-secondary)' }}>{displayVal(assetTarget)}</strong> ({assetProgress}%)</span>
        </div>
      </div>

      {/* 2. Monthly Income */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Income ({currentMonthName})</span>
          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6' }}>
            <ArrowUpRight size={18} />
          </div>
        </div>
        <div className="mono-num" style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.45rem', letterSpacing: '-0.02em' }}>
          {displayVal(income)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
          <span className="badge badge-blue">Gaji + Bonus/Lembur</span>
        </div>
      </div>

      {/* 3. Actual Spending */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Realisasi Pengeluaran</span>
          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(244, 63, 94, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f43f5e' }}>
            <ArrowDownRight size={18} />
          </div>
        </div>
        <div className="mono-num" style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.45rem', letterSpacing: '-0.02em' }}>
          {displayVal(actualSpent)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          <span>Budget: {displayVal(budgetTotal)}</span>
          <span style={{ color: remainingBudget >= 0 ? '#10b981' : '#f43f5e', fontWeight: 600 }}>
            {remainingBudget >= 0 ? `Sisa ${displayVal(remainingBudget)}` : `Over ${displayVal(Math.abs(remainingBudget))}`}
          </span>
        </div>
      </div>

      {/* 4. Tabungan & Investasi */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Alokasi Tabungan (35%)</span>
          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8b5cf6' }}>
            <PiggyBank size={18} />
          </div>
        </div>
        <div className="mono-num" style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.45rem', letterSpacing: '-0.02em' }}>
          {displayVal(savingsAllocated)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
          <span className="badge badge-purple">Kantong Bank Jago</span>
        </div>
      </div>

    </div>
  );
}
