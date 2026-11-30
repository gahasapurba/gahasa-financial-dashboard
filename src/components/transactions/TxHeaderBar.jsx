import { Plus } from 'lucide-react';

/** Judul + tombol Catat — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxHeaderBar({ tv }) {
  const { onAddClick, displayVal, filteredTransactions, totalFilteredAmount } = tv;
  return (
    <>
      {/* Header bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.2rem' }}>
            Spending Tracker ({filteredTransactions.length})
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Total Terfilter: <strong className="mono-num" style={{ color: '#f43f5e' }}>{displayVal(totalFilteredAmount)}</strong>
          </p>
        </div>

        <button 
          onClick={onAddClick}
          className="btn btn-primary"
          style={{ padding: '0.55rem 1.1rem', fontSize: '0.85rem' }}
        >
          <Plus size={16} />
          Catat Pengeluaran
        </button>
      </div>
    </>
  );
}
