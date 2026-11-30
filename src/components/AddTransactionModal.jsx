import React, { useState } from 'react';
import { X, Calendar, DollarSign, Tag, CreditCard, FileText, CheckCircle2, ArrowRight, Plus, Clock, Receipt } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useToast } from '../app/ToastContext';
import { localDateString } from '../lib/dates';

function AddTransactionModalContent({ 
  isOpen, 
  onClose, 
  onAdd, 
  onUpdate,
  initialData = null,
  categories,
  transactions = []
}) {
  const notify = useToast();
  const now = new Date();
  const todayStr = localDateString(now); // tanggal lokal (WIB), bukan UTC

  const isEdit = Boolean(initialData);

  // Form states
  const [date, setDate] = useState(initialData?.date || todayStr);
  const [time, setTime] = useState(() => {
    if (initialData?.created_at) {
      const d = new Date(initialData.created_at);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    return '';
  });
  const [description, setDescription] = useState(initialData?.description || '');
  const [category, setCategory] = useState(
    initialData?.category || categories[2]?.name || 'Daily Needs (Foods, Drinks, Utilities, Supplies, Transportations, etc) (25%)'
  );
  const [amount, setAmount] = useState(initialData ? String(initialData.amount) : '');
  const [account, setAccount] = useState(initialData?.account || 'Bank Mandiri');

  // Success view state
  const [submittedData, setSubmittedData] = useState(null);

  const resetForm = () => {
    setSubmittedData(null);
    setDescription('');
    setAmount('');
    setTime('');
    setDate(todayStr);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim() || !amount || Number(amount) <= 0) return;

    // Hitung created_at timestamp berdasarkan pilihan tanggal & waktu
    let customCreatedAt = undefined;
    if (time) {
      const [h, m] = time.split(':');
      const dObj = new Date(date);
      dObj.setHours(Number(h), Number(m), 0, 0);
      customCreatedAt = dObj.toISOString();
    } else if (date !== todayStr) {
      // Tanggal lampau tanpa spesifik waktu: set ke tengah hari jam 12:00
      const dObj = new Date(date);
      dObj.setHours(12, 0, 0, 0);
      customCreatedAt = dObj.toISOString();
    } else if (!isEdit) {
      customCreatedAt = new Date().toISOString();
    }

    const payload = {
      date,
      description: description.trim(),
      category,
      amount: Number(amount),
      account,
      is_completed: true,
      ...(customCreatedAt ? { created_at: customCreatedAt } : {})
    };

    let savedResult = null;
    try {
      savedResult = isEdit && onUpdate
        ? await onUpdate(initialData.id, payload)
        : await onAdd(payload);
    } catch (err) {
      // Jangan tampilkan layar sukses bila database menolak; form tetap terisi.
      notify(err?.message || 'Gagal menyimpan transaksi.');
      return;
    }
    if (!isEdit) {
      try {
        confetti({ 
          particleCount: 60, 
          spread: 70, 
          origin: { y: 0.6 },
          zIndex: 9999 
        });
      } catch (err) {
        console.error('Confetti error:', err);
      }
    }

    const realId = savedResult?.id || initialData?.id || 'temp-' + Date.now();

    // Tampilkan success screen (tidak auto-close agar user bisa membaca dengan tenang)
    setSubmittedData({
      ...payload,
      id: realId,
      isEdit
    });
  };

  // Hitung transaksi dan total 1 hari yang bersangkutan
  const targetDate = submittedData?.date || date;
  
  // Ambil transaksi yang bertanggal sama dari transactions (state transactions sudah diupdate oleh handleAddTransaction)
  // Gunakan Map berdasarkan ID asli agar tidak pernah ada duplikasi item
  const dayTxMap = new Map();
  transactions
    .filter(t => t.date === targetDate)
    .forEach(t => dayTxMap.set(t.id, t));

  // Pastikan item yang baru di-submit ada di map dengan ID resminya
  if (submittedData && submittedData.id) {
    dayTxMap.set(submittedData.id, {
      ...submittedData,
      created_at: submittedData.created_at || new Date().toISOString()
    });
  }

  const dayTransactions = Array.from(dayTxMap.values()).sort((a, b) => {
    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return timeB - timeA;
  });

  const totalDaySpent = dayTransactions.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

  // Jika submittedData aktif, render tampilan Alert Sukses & Ringkasan 1 Hari Ini
  if (submittedData) {
    return (
      <div className="modal-backdrop">
        <div 
          className="glass-panel animate-fade-in" 
          style={{ 
            width: '100%', 
            maxWidth: '540px', 
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            padding: '1.75rem', 
            background: 'rgba(15, 23, 42, 0.96)', 
            border: '1px solid rgba(16, 185, 129, 0.35)',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6), 0 0 30px rgba(16, 185, 129, 0.15)'
          }}
        >
          {/* Header Sukses */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'rgba(16, 185, 129, 0.2)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#10b981'
              }}>
                <CheckCircle2 size={22} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#10b981', margin: 0 }}>
                  {submittedData.isEdit ? 'Pengeluaran Berhasil Diupdate!' : 'Pengeluaran Berhasil Disimpan!'}
                </h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                  Tersimpan di Supabase • Tanggal: {submittedData.date}
                </p>
              </div>
            </div>
            <button 
              onClick={handleClose}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
            >
              <X size={20} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.1rem', paddingRight: '0.25rem' }}>
            {/* Box Ringkasan Transaksi yang Baru Ditambahkan / Diedit */}
            <div style={{
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {submittedData.isEdit ? 'Hasil Edit Transaksi' : 'Transaksi Terbaru'}
                </span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}>
                  Rp {Number(submittedData.amount).toLocaleString('id-ID')}
                </span>
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {submittedData.description}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                  🏦 {submittedData.account}
                </span>
                <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                  🏷️ {submittedData.category.split('(')[0].trim()}
                </span>
                {time && (
                  <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '0.2rem 0.5rem', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <Clock size={11} /> {time}
                  </span>
                )}
              </div>
            </div>

            {/* Rekap Spending 1 Hari Ini */}
            <div style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Receipt size={16} color="var(--primary-color)" />
                  <span style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Semua Pengeluaran Hari Ini ({targetDate})
                  </span>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {dayTransactions.length} transaksi
                </span>
              </div>

              {/* List Transaksi Hari Ini */}
              <div style={{
                maxHeight: '190px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
                paddingRight: '0.25rem'
              }}>
                {dayTransactions.map((tx, idx) => {
                  const txTime = tx.created_at ? new Date(tx.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';
                  const isCurrent = tx.id === submittedData.id;
                  return (
                    <div 
                      key={tx.id || idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.5rem 0.65rem',
                        borderRadius: '6px',
                        background: isCurrent ? 'rgba(16, 185, 129, 0.12)' : 'rgba(0, 0, 0, 0.25)',
                        border: isCurrent ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(255, 255, 255, 0.04)',
                        fontSize: '0.8rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          {txTime}
                        </span>
                        <span style={{ 
                          whiteSpace: 'nowrap', 
                          overflow: 'hidden', 
                          textOverflow: 'ellipsis', 
                          color: isCurrent ? '#34d399' : 'var(--text-primary)', 
                          fontWeight: isCurrent ? 600 : 400 
                        }}>
                          {tx.description}
                        </span>
                      </div>
                      <span style={{ fontWeight: 700, color: '#ffffff', marginLeft: '0.75rem', flexShrink: 0 }}>
                        Rp {Number(tx.amount || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Total 1 Hari Ini */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: '0.85rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)'
              }}>
                <span style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Total Pengeluaran Hari Ini:
                </span>
                <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#38bdf8' }}>
                  Rp {totalDaySpent.toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </div>

          {/* Action Footer (TIDAK auto close, user bebas baca & tutup saat siap) */}
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem', paddingTop: '0.85rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
            <button 
              type="button" 
              onClick={resetForm}
              className="btn btn-secondary"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
            >
              <Plus size={15} />
              <span>Tambah Lagi</span>
            </button>
            <button 
              type="button" 
              onClick={handleClose}
              className="btn btn-primary"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
            >
              <span>Selesai & Tutup</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '500px', padding: '1.75rem', background: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255, 255, 255, 0.12)' }}>
        
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {isEdit ? 'Edit Pengeluaran' : 'Catat Pengeluaran Baru'}
          </h3>
          <button 
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          
          {/* Nominal */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', fontWeight: 500 }}>
              Nominal Transaksi (Rp) *
            </label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#10b981', fontWeight: 700, fontSize: '0.9rem' }}>Rp</span>
              <input 
                type="number"
                placeholder="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem 0.75rem 3rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(0, 0, 0, 0.4)',
                  border: '1px solid var(--border-subtle)',
                  color: '#ffffff',
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  outline: 'none'
                }}
              />
            </div>
          </div>

          {/* Deskripsi */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', fontWeight: 500 }}>
              Deskripsi Pengeluaran *
            </label>
            <input 
              type="text"
              placeholder="Contoh: Food - KFC Terminal 1 Bandara Soekarno Hatta"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{
                width: '100%',
                padding: '0.65rem 1rem',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(0, 0, 0, 0.4)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                fontSize: '0.875rem',
                outline: 'none'
              }}
            />
          </div>

          <div className="modal-two-col">
            {/* Tanggal & Waktu */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                  Tanggal *
                </label>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  Jam (Opsional)
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input 
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  style={{
                    flex: 1.6,
                    boxSizing: 'border-box',
                    padding: '0.7rem 0.85rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(0, 0, 0, 0.4)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '0.875rem',
                    outline: 'none',
                    height: '44px'
                  }}
                />
                <input 
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="HH:mm"
                  title="Waktu pencatatan. Jika kosong, default ke timestamp sekarang atau 12:00."
                  style={{
                    flex: 1,
                    boxSizing: 'border-box',
                    padding: '0.7rem 0.5rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(0, 0, 0, 0.4)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '0.875rem',
                    outline: 'none',
                    height: '44px',
                    textAlign: 'center'
                  }}
                />
              </div>
            </div>

            {/* Rekening */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.45rem', fontWeight: 500 }}>
                Rekening Sumber *
              </label>
              <select 
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '0.7rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(15, 23, 42, 0.95)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                  fontSize: '0.875rem',
                  outline: 'none',
                  height: '44px',
                  cursor: 'pointer'
                }}
              >
                <option value="Bank Mandiri">Bank Mandiri (Utama / Payroll)</option>
                <option value="Bank Jago">Bank Jago (Kas Harian & Kantong)</option>
                <option value="Tunai / Cash">Tunai / Cash</option>
              </select>
            </div>
          </div>

          {/* Kategori Alokasi */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', fontWeight: 500 }}>
              Kategori Alokasi
            </label>
            <select 
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{
                width: '100%',
                padding: '0.65rem 0.75rem',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(15, 23, 42, 0.95)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                outline: 'none'
              }}
            >
              {categories.map(c => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* Buttons */}
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
            <button 
              type="button" 
              onClick={onClose}
              className="btn btn-secondary"
              style={{ flex: 1 }}
            >
              Batal
            </button>
            <button 
              type="submit"
              className="btn btn-primary"
              style={{ flex: 1 }}
            >
              Simpan Transaksi
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}

// Isi modal dipasang hanya saat terbuka: semua hook berjalan dengan urutan tetap
// dan form selalu mulai bersih setiap kali modal dibuka.
export default function AddTransactionModal(props) {
  return props.isOpen ? <AddTransactionModalContent {...props} /> : null;
}
