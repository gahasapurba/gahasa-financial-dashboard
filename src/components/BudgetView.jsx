import React, { useState } from 'react';
import { CheckCircle2, Edit3, Target, PiggyBank, Coins, TrendingUp } from 'lucide-react';
import { formatIDR } from '../lib/dataStore';

export default function BudgetView({ 
  currentBudget, 
  actualSpentByCategory, 
  onSaveBudget, 
  monthName,
  hideValues = false,
  onRequirePin
}) {
  const displayVal = (amount) => (hideValues ? '••••••••' : formatIDR(amount));
  const [isEditing, setIsEditing] = useState(false);
  const [salaryInput, setSalaryInput] = useState(currentBudget?.monthly_salary || 0);
  const [bonusInput, setBonusInput] = useState(currentBudget?.bonus_allowance || 0);
  const [notesInput, setNotesInput] = useState(currentBudget?.notes || '');

  React.useEffect(() => {
    setSalaryInput(currentBudget?.monthly_salary || 0);
    setBonusInput(currentBudget?.bonus_allowance || 0);
    setNotesInput(currentBudget?.notes || '');
  }, [currentBudget]);

  const totalIncome = Number(salaryInput) + Number(bonusInput);

  const totalSavings = Math.round(totalIncome * 0.35);
  const totalInvestment = Math.round(totalIncome * 0.05);
  const emasBullion = Math.round(totalIncome * 0.025);
  const sahamReksadana = totalInvestment - emasBullion;

  const savingsConfig = [
    { key: 'general_savings', label: 'General Savings', pct: 10, color: '#10b981', val: Math.round(totalIncome * 0.10) },
    { key: 'marriage_savings', label: 'Marriage Savings', pct: 5, color: '#14b8a6', val: Math.round(totalIncome * 0.05) },
    { key: 'family_savings', label: 'Family Savings', pct: 5, color: '#06b6d4', val: Math.round(totalIncome * 0.05) },
    { key: 'social_savings', label: 'Social Savings', pct: 5, color: '#3b82f6', val: Math.round(totalIncome * 0.05) },
    { key: 'emergency_savings', label: 'Emergency Savings', pct: 5, color: '#ef4444', val: Math.round(totalIncome * 0.05) },
  ];

  const expensesConfig = [
    { key: 'housing_budget', matchName: 'Housing (21%)', label: 'Housing (Cicilan/Rumah)', pct: 21, color: '#6366f1' },
    { key: 'subscriptions_budget', matchName: 'Subscriptions (11%)', label: 'Subscriptions (Langganan)', pct: 11, color: '#8b5cf6' },
    { key: 'daily_needs_budget', matchName: 'Daily Needs (Foods, Drinks, Utilities, Supplies, Transportations, etc) (25%)', label: 'Daily Needs (Makan, Minum, Transport)', pct: 25, color: '#ec4899' },
    { key: 'shopping_budget', matchName: 'Shopping (8%)', label: 'Shopping (Belanja & Hiburan)', pct: 8, color: '#f59e0b' },
  ];

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const handleSave = async () => {
    const salary = Number(salaryInput);
    const bonus = Number(bonusInput);
    if (!Number.isFinite(salary) || !Number.isFinite(bonus) || salary < 0 || bonus < 0) {
      setSaveError('Gaji dan bonus harus berupa angka ≥ 0.');
      return;
    }
    const updateObj = {
      monthly_salary: Number(salaryInput),
      bonus_allowance: Number(bonusInput),
      notes: notesInput.trim(),
      general_savings: Math.round(totalIncome * 0.10),
      marriage_savings: Math.round(totalIncome * 0.05),
      family_savings: Math.round(totalIncome * 0.05),
      social_savings: Math.round(totalIncome * 0.05),
      emergency_savings: Math.round(totalIncome * 0.05),
      investments: Math.round(totalIncome * 0.05),
      housing_budget: Math.round(totalIncome * 0.21),
      subscriptions_budget: Math.round(totalIncome * 0.11),
      daily_needs_budget: Math.round(totalIncome * 0.25),
      shopping_budget: Math.round(totalIncome * 0.08),
    };
    setIsSaving(true);
    setSaveError('');
    try {
      const result = await onSaveBudget(currentBudget.year, currentBudget.month, updateObj);
      setIsEditing(false);
      if (result?.notesSkipped && updateObj.notes) {
        window.alert('Income tersimpan. Keterangan belum bisa disimpan karena kolom "notes" belum ada di database.');
      }
    } catch (err) {
      // Form tetap terbuka agar input tidak hilang dan bisa dicoba lagi.
      setSaveError(err?.message || 'Gagal menyimpan. Coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="desktop-grid-2col">
      
      {/* 1. Monthly Income & Alokasi Belanja */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Target size={18} style={{ color: '#ec4899' }} />
              Alokasi Pengeluaran ({monthName})
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Realisasi Belanja Aktual vs Limit Budget
            </p>
          </div>

          <button 
            className="btn btn-secondary"
            onClick={() => {
              if (isEditing) {
                setIsEditing(false);
              } else if (hideValues && onRequirePin) {
                onRequirePin(() => setIsEditing(true));
              } else {
                setIsEditing(true);
              }
            }}
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem' }}
          >
            <Edit3 size={14} />
            {isEditing ? 'Batal' : 'Ubah Income'}
          </button>
        </div>

        {/* Info Notes Badge jika ada catatan lembur/THR */}
        {currentBudget?.notes && !isEditing && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 0.85rem', background: 'rgba(59, 130, 246, 0.08)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(59, 130, 246, 0.25)', marginBottom: '1.15rem', fontSize: '0.78rem', color: '#93c5fd' }}>
            <span style={{ fontWeight: 700, color: '#60a5fa' }}>Keterangan Tambahan:</span>
            <span>{currentBudget.notes}</span>
          </div>
        )}

        {isEditing && (
          <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.25rem', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>Gaji Pokok (Rp)</label>
                <input 
                  type="number" 
                  value={salaryInput} 
                  onChange={(e) => setSalaryInput(e.target.value)}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', background: 'rgba(0,0,0,0.5)', border: '1px solid var(--border-subtle)', color: '#fff' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>Bonus / Lembur / THR (Rp)</label>
                <input 
                  type="number" 
                  value={bonusInput} 
                  onChange={(e) => setBonusInput(e.target.value)}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', background: 'rgba(0,0,0,0.5)', border: '1px solid var(--border-subtle)', color: '#fff' }}
                />
              </div>
            </div>

            {/* Note Input */}
            <div style={{ marginBottom: '0.85rem' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Keterangan / Note (misal: "Bonus project Q1", "Lembur akhir bulan", "THR Lebaran")
              </label>
              <input 
                type="text" 
                placeholder="Tuliskan keterangan uang tambahan..."
                value={notesInput} 
                onChange={(e) => setNotesInput(e.target.value)}
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', background: 'rgba(0,0,0,0.5)', border: '1px solid var(--border-subtle)', color: '#fff', fontSize: '0.85rem' }}
              />
            </div>

            {saveError && (
              <div role="alert" style={{ marginBottom: '0.75rem', padding: '0.55rem 0.85rem', borderRadius: 'var(--radius-md)', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', color: '#fca5a5', fontSize: '0.8rem' }}>
                {saveError}
              </div>
            )}
            <button className="btn btn-primary" onClick={handleSave} disabled={isSaving} style={{ width: '100%', padding: '0.55rem', fontSize: '0.85rem' }}>
              {isSaving ? 'Menyimpan…' : 'Simpan & Recalculate'}
            </button>
          </div>
        )}

        {/* Expenses List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {expensesConfig.map(exp => {
            const budgetVal = currentBudget ? Number(currentBudget[exp.key] || 0) : 0;
            const actualVal = actualSpentByCategory[exp.matchName] || 0;
            const pctUsed = budgetVal > 0 ? Math.round((actualVal / budgetVal) * 100) : 0;
            const isOver = actualVal > budgetVal;

            return (
              <div key={exp.key} style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '0.95rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <div style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: exp.color }} />
                    <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{exp.label} ({exp.pct}%)</span>
                  </div>
                  <div className="mono-num" style={{ fontSize: '0.85rem' }}>
                    <span style={{ color: isOver ? '#ef4444' : 'var(--text-primary)', fontWeight: 700 }}>{displayVal(actualVal)}</span>
                    <span style={{ color: 'var(--text-muted)' }}> / {displayVal(budgetVal)}</span>
                  </div>
                </div>

                <div style={{ width: '100%', height: '7px', background: 'rgba(255, 255, 255, 0.08)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div 
                    style={{ 
                      width: `${Math.min(pctUsed, 100)}%`, 
                      height: '100%', 
                      background: isOver ? '#ef4444' : exp.color,
                      borderRadius: '999px'
                    }} 
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.4rem', fontSize: '0.75rem' }}>
                  <span style={{ color: isOver ? '#ef4444' : 'var(--text-secondary)' }}>
                    {isOver ? `Over +${displayVal(actualVal - budgetVal)}` : `Sisa ${displayVal(budgetVal - actualVal)}`}
                  </span>
                  <span className="mono-num" style={{ color: isOver ? '#ef4444' : 'var(--text-muted)' }}>{pctUsed}% terpakai</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Savings Allocations (35% Tabungan) */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <div style={{ marginBottom: '1.25rem' }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <PiggyBank size={18} style={{ color: '#10b981' }} />
            Kantong Tabungan & Investasi (35%)
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Alokasi otomatis ke Kantong Bank Jago dari total pendapatan bulan ini
          </p>
        </div>

        {/* Tabungan Biasa (General, Marriage, Family, Social, Emergency) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
          {savingsConfig.map(sav => {
            const val = currentBudget ? Number(currentBudget[sav.key] || 0) : sav.val;
            return (
              <div 
                key={sav.key} 
                style={{ 
                  background: 'rgba(255, 255, 255, 0.02)', 
                  padding: '0.85rem', 
                  borderRadius: 'var(--radius-md)', 
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.35rem' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: sav.color }} />
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>{sav.label}</span>
                  </div>
                  <div className="mono-num" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {displayVal(val)}
                  </div>
                </div>
                <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  <span>{sav.pct}%</span>
                  <CheckCircle2 size={13} style={{ color: '#10b981' }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Khusus Pembagian Portofolio Investasi: Emas vs Saham */}
        <div style={{ background: 'rgba(245, 158, 11, 0.04)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid rgba(245, 158, 11, 0.25)', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Coins size={16} style={{ color: '#f59e0b' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#fbbf24' }}>
                Pembagian Investasi (Total 5%: {displayVal(currentBudget ? Number(currentBudget.investments || 0) : totalInvestment)})
              </span>
            </div>
            <span className="badge badge-amber" style={{ fontSize: '0.7rem' }}>50% Emas &bull; 50% Saham</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Investasi Emas (2.5%)</div>
              <div className="mono-num" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fbbf24' }}>
                {displayVal(emasBullion)}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Gold Bullion Antam/Jago</div>
            </div>

            <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(132, 204, 22, 0.2)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Investasi Saham (2.5%)</div>
              <div className="mono-num" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#a3e635' }}>
                {displayVal(sahamReksadana)}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Saham & Reksadana Bibit/Jago</div>
            </div>
          </div>
        </div>

        {/* Total Tabungan Bulanan */}
        <div style={{ padding: '1rem', background: 'rgba(16, 185, 129, 0.06)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(16, 185, 129, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#34d399' }}>Total Alokasi Tabungan Bulanan</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>35% dari total pendapatan bulan berjalan</div>
          </div>
          <div className="mono-num" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#34d399' }}>
            {displayVal(totalIncome * 0.35)}
          </div>
        </div>
      </div>

    </div>
  );
}
