/** Paginasi — dipindah apa adanya dari TransactionsView (Fase 2). */
export default function TxPagination({ tv }) {
  const { currentPage, setCurrentPage, filteredTransactions, totalPages } = tv;
  return (
    <>
      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1.25rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-subtle)', fontSize: '0.8rem', color: 'var(--text-secondary)', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span>Halaman {currentPage} dari {totalPages} ({filteredTransactions.length} item)</span>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button 
              className="btn btn-secondary" 
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            >
              Sebelumnya
            </button>
            <button 
              className="btn btn-secondary" 
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}
    </>
  );
}
