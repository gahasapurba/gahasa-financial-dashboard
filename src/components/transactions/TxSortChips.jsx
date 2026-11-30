import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

/** Urutan prioritas multi-sort — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxSortChips({ tv }) {
  const { sortRules, removeSortRule, toggleSortOrder } = tv;
  return (
    <>
      {/* Multi-Sort Order Chips Bar (Menampilkan urutan prioritas sorting) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem', marginBottom: '1rem', fontSize: '0.75rem' }}>
        <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <ArrowUpDown size={12} />
          <span>Urutan Sort:</span>
        </span>
        {sortRules.map((rule, idx) => {
          const fieldLabels = {
            date: 'Tanggal',
            amount: 'Nominal',
            description: 'Deskripsi',
            category: 'Kategori',
            account: 'Rekening'
          };
          return (
            <span
              key={rule.field}
              onClick={() => toggleSortOrder(rule.field)}
              style={{
                background: 'rgba(139, 92, 246, 0.15)',
                border: '1px solid rgba(139, 92, 246, 0.3)',
                color: '#ddd6fe',
                padding: '0.2rem 0.5rem',
                borderRadius: 'var(--radius-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                cursor: 'pointer'
              }}
              title={`Prioritas ${idx + 1}. Klik untuk balik arah (${rule.order === 'asc' ? 'Naik' : 'Turun'})`}
            >
              <strong style={{ color: '#a78bfa' }}>#{idx + 1}</strong>
              <span>{fieldLabels[rule.field]}</span>
              {rule.order === 'asc' ? <ArrowUp size={11} color="#10b981" /> : <ArrowDown size={11} color="#f43f5e" />}
              {sortRules.length > 1 && (
                <span 
                  onClick={(e) => { e.stopPropagation(); removeSortRule(rule.field); }}
                  style={{ marginLeft: '0.1rem', cursor: 'pointer', opacity: 0.7 }}
                  title="Hapus level sort ini"
                >
                  &times;
                </span>
              )}
            </span>
          );
        })}
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: '0.2rem' }}>
          (💡 Shift+Klik header tabel untuk multi-sort bertingkat)
        </span>
      </div>
    </>
  );
}
