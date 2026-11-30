import React, { useState } from 'react';
import { Landmark, Shield, Edit2, Check, Target, Sparkles, Coins, TrendingUp, History, Lock } from 'lucide-react';
import { formatIDR } from '../lib/dataStore';
import { useToast } from '../app/ToastContext';

export default function AssetsView({ 
  liquidData, 
  nonLiquidAssets, 
  onUpdateAsset,
  hideValues = false,
  onRequirePin
}) {
  const notify = useToast();
  const [editingAsset, setEditingAsset] = useState(null);
  const [tempBalance, setTempBalance] = useState('');
  const [tempNotes, setTempNotes] = useState('');

  const displayVal = (amt) => (hideValues ? '••••••••' : formatIDR(amt));

  const totalLiquid = liquidData.totalBankJagoLiquid || 0;
  const totalNonLiquid = (nonLiquidAssets || []).reduce((sum, a) => sum + Number(a.balance || 0), 0);
  const grandTotalNetWorth = totalLiquid + totalNonLiquid;
  const assetTarget = liquidData.netWorthTarget || 0;

  const startEdit = (asset) => {
    if (hideValues && onRequirePin) {
      onRequirePin(() => {
        setEditingAsset(asset.name);
        setTempBalance(asset.balance);
        setTempNotes(asset.notes || '');
      });
      return;
    }
    setEditingAsset(asset.name);
    setTempBalance(asset.balance);
    setTempNotes(asset.notes || '');
  };

  const handleSave = async (name) => {
    try {
      await onUpdateAsset(name, Number(tempBalance), tempNotes);
      setEditingAsset(null);
    } catch (err) {
      notify(err?.message || 'Gagal menyimpan aset.');
    }
  };

  return (
    <div style={{ marginBottom: '2.5rem' }}>
      
      {/* 1. Net Worth Hero Banner */}
      <div className="glass-panel" style={{ padding: '1.75rem 2rem', marginBottom: '1.75rem', background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(16, 185, 129, 0.08) 100%)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1.5rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <Sparkles size={16} style={{ color: '#10b981' }} />
              <span style={{ fontSize: '0.85rem', color: '#34d399', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Portofolio Kekayaan Bersih (Net Worth)
              </span>
            </div>
            <div className="mono-num" style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
              {displayVal(grandTotalNetWorth)}
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              Likuid Bank Jago: <strong style={{ color: '#34d399' }}>{displayVal(totalLiquid)}</strong> &bull; Non-Likuid Mandiri/BPJS: <strong style={{ color: '#60a5fa' }}>{displayVal(totalNonLiquid)}</strong>
            </p>
          </div>

          <div style={{ background: 'rgba(255, 255, 255, 0.04)', padding: '1.25rem 1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-subtle)', minWidth: '260px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
              <Target size={14} style={{ color: '#10b981' }} />
              <span>Target Tabungan & Aset</span>
            </div>
            <div className="mono-num" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {displayVal(assetTarget)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', marginTop: '0.45rem' }}>
              <span style={{ color: '#34d399', fontWeight: 600 }}>Tercapai {((grandTotalNetWorth / assetTarget) * 100).toFixed(1)}%</span>
              <span style={{ color: 'var(--text-muted)' }}>Surplus +{formatIDR(grandTotalNetWorth - assetTarget)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Annual Cumulative Tracker (2024 Statis, 2025 Statis, 2026 Dinamis) */}
      <div className="glass-panel" style={{ padding: '1.25rem 1.5rem', marginBottom: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <History size={18} style={{ color: '#8b5cf6' }} />
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Akumulasi Grand Total Savings & Investments Lintas Tahun
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Tahun 2024 & 2025 tercatat statis historis &bull; Tahun 2026 & selanjutnya terhitung dinamis dari akumulasi tabungan bulanan
              </p>
            </div>
          </div>
          <span className="badge badge-purple">Total: {displayVal(totalLiquid)}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '1rem' }}>
          {/* 2024 */}
          <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Tahun 2024</span>
              <span className="badge badge-blue" style={{ fontSize: '0.7rem' }}>Statis</span>
            </div>
            <div className="mono-num" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {displayVal(liquidData.pastSavingsByYear?.['2024'] || 0)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              Grand Total Savings & Investments 2024
            </div>
          </div>

          {/* 2025 */}
          <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Tahun 2025</span>
              <span className="badge badge-blue" style={{ fontSize: '0.7rem' }}>Statis</span>
            </div>
            <div className="mono-num" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {displayVal(liquidData.pastSavingsByYear?.['2025'] || 0)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              Grand Total Savings & Investments 2025
            </div>
          </div>

          {/* 2026 */}
          <div style={{ background: 'rgba(16, 185, 129, 0.06)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#34d399', fontWeight: 600 }}>Tahun 2026 (Berjalan)</span>
              <span className="badge badge-emerald" style={{ fontSize: '0.7rem' }}>Dinamis</span>
            </div>
            <div className="mono-num" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#34d399' }}>
              {displayVal(liquidData.currentYearSavingsTotal || 0)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              Akumulasi dari kalkulasi Budgeting Sheet 2026
            </div>
          </div>
        </div>
      </div>

      {/* 3. Main Grid: Liquid Bank Jago (Left) & Non-Liquid (Right) */}
      <div className="desktop-grid-2col">
        
        {/* Sisi Kiri: Tabungan Likuid (Bank Jago) - Otomatis / Dinamis (Non-Editable) */}
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Landmark size={18} style={{ color: '#10b981' }} />
                Tabungan Likuid Bank Jago (Dinamis)
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Dihitung otomatis dari rumus Google Sheet & akumulasi budget tabungan
              </p>
            </div>
            <span className="badge badge-emerald">Total: {displayVal(totalLiquid)}</span>
          </div>

          {/* Notice info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.65rem 0.85rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', marginBottom: '1rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            <Lock size={13} style={{ color: '#10b981' }} />
            <span>Seluruh nominal kantong likuid ini terkunci otomatis mengikuti rumus akumulasi tabungan.</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {liquidData.pockets.map(pocket => (
              <div 
                key={pocket.name}
                style={{ 
                  background: pocket.isInvestment ? 'rgba(245, 158, 11, 0.04)' : 'rgba(255, 255, 255, 0.02)', 
                  padding: '1rem', 
                  borderRadius: 'var(--radius-md)', 
                  border: `1px solid ${pocket.isInvestment ? 'rgba(245, 158, 11, 0.2)' : 'var(--border-subtle)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: pocket.color }} />
                    <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                      {pocket.name}
                    </span>
                    {pocket.isInvestment && (
                      <span className="badge badge-amber" style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>
                        Investasi ({pocket.ratio})
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{pocket.notes}</div>
                </div>

                <div className="mono-num" style={{ fontWeight: 800, fontSize: '1rem', color: pocket.isInvestment ? '#fbbf24' : '#34d399', whiteSpace: 'nowrap' }}>
                  {displayVal(pocket.balance)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sisi Kanan: Aset Non-Likuid & Pensiun (Manual Editable) */}
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Shield size={18} style={{ color: '#3b82f6' }} />
                Aset Non-Likuid & Pensiun (Manual Update)
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Dana Pensiun Mandiri, JHT & JP BPJS TK, MHC, Premi AXA
              </p>
            </div>
            <span className="badge badge-blue">Total: {displayVal(totalNonLiquid)}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.65rem 0.85rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', marginBottom: '1rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            <Edit2 size={13} style={{ color: '#3b82f6' }} />
            <span>Klik ikon pensil untuk memperbarui saldo premi, JHT, dan dana pensiun Anda.</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {(nonLiquidAssets || []).map(asset => (
              <div 
                key={asset.name}
                style={{ 
                  background: 'rgba(255, 255, 255, 0.02)', 
                  padding: '1rem', 
                  borderRadius: 'var(--radius-md)', 
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem'
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{asset.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{asset.account_name} &bull; {asset.notes}</div>
                </div>

                {editingAsset === asset.name ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                    <input 
                      type="number"
                      value={tempBalance}
                      onChange={(e) => setTempBalance(e.target.value)}
                      style={{ padding: '0.35rem 0.5rem', borderRadius: '4px', background: 'rgba(0,0,0,0.5)', border: '1px solid var(--border-accent)', color: '#fff', fontSize: '16px', width: '130px' }}
                    />
                    <button 
                      onClick={() => handleSave(asset.name)}
                      className="btn btn-primary"
                      style={{ padding: '0.35rem 0.6rem' }}
                    >
                      <Check size={14} />
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
                    <span className="mono-num" style={{ fontWeight: 700, fontSize: '0.95rem', color: '#60a5fa' }}>
                      {displayVal(asset.balance)}
                    </span>
                    <button 
                      onClick={() => startEdit(asset)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
                      title="Edit Saldo"
                    >
                      <Edit2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
