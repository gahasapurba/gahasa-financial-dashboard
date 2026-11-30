import React, { useState } from 'react';
import { 
  X, 
  Sparkles, 
  Send, 
  Copy, 
  Check, 
  ArrowRight, 
  Info, 
  Trash2, 
  CheckCircle2, 
  Calendar,
  CreditCard,
  Tag,
  Clock,
  Receipt
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useToast } from '../app/ToastContext';

/**
 * Smart Natural Language Expense Parser
 * Membaca input bahasa santai Indonesia / Inggris yang biasa diketik ke Gemini:
 * Contoh:
 * - "makan padang 30rb mandiri, kopi lokali 44k jago"
 * - "transport grab 13.100 jago"
 * - "subs netflix 186.000 mandiri"
 * - "token pln 100rb mandiri"
 */
export function parseNaturalLanguageExpenses(text, defaultDate = new Date().toISOString().split('T')[0]) {
  if (!text || !text.trim()) return [];

  // Pisahkan baris atau pemisah koma / titik koma
  // Tapi hati-hati dengan format angka seperti 13.100
  const lines = text.split(/\n+/).flatMap(line => {
    // Jika dalam 1 baris ada beberapa item dipisahkan koma dan ada indikator nominal di tiap bagian
    const parts = line.split(/,(?![0-9]{3})/);
    return parts.length > 1 ? parts : [line];
  });

  const parsed = [];

  for (const rawLine of lines) {
    // Bersihkan prefix list seperti "1. ", "- ", "* ", "• " tanpa merusak angka nominal murni
    const trimmed = rawLine.trim().replace(/^[-*•]\s*|^(\d+[\.\)]\s+)/, '');
    if (!trimmed) continue;

    // 1. Ekstrak Waktu Custom terlebih dahulu (cth: "jam 14:30", "14:30", "jam 09.15", "jam 8 malam", "jam 7 pagi")
    // agar waktu seperti 14:30 tidak salah dibaca sebagai nominal Rp 14
    let customItemHour = null;
    let customItemMinute = 0;
    const timeColonMatch = trimmed.match(/\b(?:jam\s*)?([01]?[0-9]|2[0-3]):([0-5][0-9])\b/i);
    const timeDotMatch = !timeColonMatch ? trimmed.match(/\bjam\s*([01]?[0-9]|2[0-3])\.([0-5][0-9])\b/i) : null;
    const simpleHourMatch = !timeColonMatch && !timeDotMatch ? trimmed.match(/\bjam\s*([1-9]|1[0-2])(?:\s*(pagi|siang|sore|malam))?\b/i) : null;

    let textForAmount = trimmed;
    if (timeColonMatch) {
      customItemHour = parseInt(timeColonMatch[1], 10);
      customItemMinute = parseInt(timeColonMatch[2], 10);
      textForAmount = textForAmount.replace(timeColonMatch[0], ' ');
    } else if (timeDotMatch) {
      customItemHour = parseInt(timeDotMatch[1], 10);
      customItemMinute = parseInt(timeDotMatch[2], 10);
      textForAmount = textForAmount.replace(timeDotMatch[0], ' ');
    } else if (simpleHourMatch) {
      let h = parseInt(simpleHourMatch[1], 10);
      const period = (simpleHourMatch[2] || '').toLowerCase();
      if ((period === 'sore' || period === 'malam') && h < 12) h += 12;
      if (period === 'siang' && h < 11) h += 12;
      customItemHour = h;
      customItemMinute = 0;
      textForAmount = textForAmount.replace(simpleHourMatch[0], ' ');
    }

    // 2. Ekstrak Nominal dari teks (misal: 5000000, 388.760, 44rb, 44k, 13,100, 15000, 15rb)
    const amountRegex = /(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+)(?:\s*(rb|k|ribu|jt|juta))?/i;
    const match = textForAmount.match(amountRegex);
    if (!match) continue;

    let numStr = match[1].replace(/[.,]/g, '');
    let multiplier = 1;
    const unit = (match[2] || '').toLowerCase();
    if (unit === 'rb' || unit === 'k' || unit === 'ribu') {
      multiplier = 1000;
    } else if (unit === 'jt' || unit === 'juta') {
      multiplier = 1000000;
    }

    let amount = parseInt(numStr, 10);
    // Jika format angka ribuan dengan titik/koma asli (cth 13.100 -> match[1]="13.100", numStr="13100")
    if (match[1].includes('.') || match[1].includes(',')) {
      const parts = match[1].split(/[.,]/);
      if (parts[parts.length - 1].length === 3) {
        amount = parseInt(parts.join(''), 10);
      } else {
        amount = amount * multiplier;
      }
    } else {
      amount = amount * multiplier;
    }

    if (isNaN(amount) || amount <= 0) continue;

    // 3. Ekstrak Akun Pembayaran (Mandiri vs Jago vs Tunai / Cash)
    let account = 'Bank Jago'; // Default operasional harian
    const lower = trimmed.toLowerCase();
    if (lower.includes('tunai') || lower.includes('cash')) {
      account = 'Tunai / Cash';
    } else if (lower.includes('mandiri')) {
      account = 'Bank Mandiri';
    } else if (lower.includes('jago')) {
      account = 'Bank Jago';
    } else if (lower.includes('subs') || lower.includes('hotel') || lower.includes('bobobox') || lower.includes('token') || lower.includes('ipl')) {
      account = 'Bank Mandiri';
    }

    // 4. Ekstrak Deskripsi (Hilangkan nominal, waktu, dan keyword akun)
    let desc = textForAmount
      .replace(match[0], '')
      .replace(/\bjam\b/gi, '')
      .replace(/\b(di|via|pakai|by|bank)?\s*(mandiri|jago|tunai|cash)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!desc) desc = 'Pengeluaran';

    // 5. Deteksi Kategori
    let category = 'Daily Needs (Foods, Drinks, Utilities, Supplies, Transportations, etc) (25%)';
    const dLower = desc.toLowerCase();

    if (
      dLower.includes('subs') || dLower.includes('netflix') || dLower.includes('spotify') || 
      dLower.includes('disney') || dLower.includes('kuota') || dLower.includes('telkomsel') || 
      dLower.includes('microsoft') || dLower.includes('google suite') || dLower.includes('icloud') || 
      dLower.includes('gemini') || dLower.includes('fomo') || dLower.includes('scribd') || 
      dLower.includes('netlify')
    ) {
      category = 'Subscriptions (11%)';
    } else if (
      dLower.includes('bobobox') || dLower.includes('hotel') || dLower.includes('penginapan') || 
      dLower.includes('kost') || dLower.includes('ipl') || dLower.includes('token') || 
      dLower.includes('pln') || dLower.includes('listrik') || dLower.includes('wifi')
    ) {
      category = 'Housing (21%)';
    } else if (
      dLower.includes('cinepolis') || dLower.includes('xxi') || dLower.includes('karaoke') || 
      dLower.includes('funworld') || dLower.includes('bioskop') || dLower.includes('uniqlo') || 
      dLower.includes('sepatu') || dLower.includes('baju') || dLower.includes('tokopedia') || 
      dLower.includes('shopee') || dLower.includes('tiket') || dLower.includes('laptop')
    ) {
      category = 'Shopping (8%)';
    }

    // Capitalize description nicely
    const cleanDesc = desc.charAt(0).toUpperCase() + desc.slice(1);

    // Hitung Timestamp secara aman
    let itemTimestamp;
    try {
      if (customItemHour !== null && !isNaN(customItemHour)) {
        const dObj = new Date(defaultDate + 'T00:00:00');
        dObj.setHours(customItemHour, customItemMinute || 0, parsed.length, 0);
        itemTimestamp = dObj.toISOString();
      } else {
        const baseTime = Date.now();
        itemTimestamp = new Date(baseTime + (parsed.length * 1000)).toISOString();
      }
    } catch (err) {
      itemTimestamp = new Date().toISOString();
    }

    parsed.push({
      id: crypto.randomUUID(),
      date: defaultDate,
      description: cleanDesc,
      amount,
      category,
      account,
      is_completed: true,
      created_at: itemTimestamp
    });
  }

  return parsed;
}

function GeminiChatSyncModalContent({ 
  isOpen, 
  onClose, 
  onBatchAdd, 
  categories = [],
  transactions = []
}) {
  const notify = useToast();
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [defaultTime, setDefaultTime] = useState('');
  const [inputText, setInputText] = useState('');
  const [parsedItems, setParsedItems] = useState([]);
  const [activeSubTab, setActiveSubTab] = useState('QUICK_CHAT'); // 'QUICK_CHAT' or 'GEMINI_SYNC'
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedBatch, setSubmittedBatch] = useState(null);

  // Template prompt yang bisa dicopy user ke Gemini Web
  const geminiPromptTemplate = `Halo Gemini, tolong rekap semua pengeluaran saya hari ini dalam format baris teks sederhana per item:
[Nama Pengeluaran] [Nominal] [Akun: Mandiri/Jago]
Contoh:
Kopi Lokali 44rb jago
Grab Bike 13.100 jago
Netlify 92rb mandiri`;

  const handleTextChange = (e) => {
    const text = e.target.value;
    setInputText(text);
    const results = parseNaturalLanguageExpenses(text, selectedDate);
    // Jika user sudah menyetel defaultTime di selector, terapkan jika item belum ada waktu spesifik
    if (defaultTime) {
      const [h, m] = defaultTime.split(':');
      results.forEach((it, idx) => {
        const dObj = new Date(selectedDate);
        dObj.setHours(Number(h), Number(m), idx, 0);
        it.created_at = dObj.toISOString();
      });
    }
    setParsedItems(results);
  };

  const handleDateChange = (newDate) => {
    setSelectedDate(newDate);
    setParsedItems(prev => prev.map(p => {
      let newCreatedAt = p.created_at;
      if (p.created_at) {
        const oldD = new Date(p.created_at);
        const newD = new Date(newDate);
        newD.setHours(oldD.getHours(), oldD.getMinutes(), oldD.getSeconds(), 0);
        newCreatedAt = newD.toISOString();
      }
      return { ...p, date: newDate, created_at: newCreatedAt };
    }));
  };

  const handleDefaultTimeChange = (newTime) => {
    setDefaultTime(newTime);
    if (!newTime) return;
    const [h, m] = newTime.split(':');
    setParsedItems(prev => prev.map((it, idx) => {
      const dObj = new Date(selectedDate);
      dObj.setHours(Number(h), Number(m), idx, 0);
      return { ...it, created_at: dObj.toISOString() };
    }));
  };

  const handleUpdateItemField = (index, field, value) => {
    setParsedItems(prev => prev.map((item, idx) => {
      if (idx !== index) return item;
      if (field === 'time') {
        if (!value) return item;
        const [h, m] = value.split(':');
        const dObj = new Date(item.date || selectedDate);
        dObj.setHours(Number(h), Number(m), idx, 0);
        return { ...item, created_at: dObj.toISOString() };
      }
      return { ...item, [field]: value };
    }));
  };

  const handleRemoveItem = (index) => {
    setParsedItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(geminiPromptTemplate);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const resetForm = () => {
    setSubmittedBatch(null);
    setInputText('');
    setParsedItems([]);
    setDefaultTime('');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSaveAll = async () => {
    if (parsedItems.length === 0) return;
    setIsSubmitting(true);
    try {
      const savedList = await onBatchAdd(parsedItems);
      try {
        confetti({ 
          particleCount: 75, 
          spread: 80, 
          origin: { y: 0.6 },
          zIndex: 9999 
        });
      } catch (e) {
        console.error('Confetti error:', e);
      }
      
      const realItems = (savedList && savedList.length > 0) ? savedList : parsedItems;
      // Simpan batch yang berhasil disimpan ke state untuk success screen
      setSubmittedBatch({
        items: [...realItems],
        date: selectedDate
      });
      setInputText('');
      setParsedItems([]);
    } catch (err) {
      console.error("Gagal menyimpan transaksi:", err);
      notify(err?.message || 'Gagal menyimpan transaksi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalAmount = parsedItems.reduce((sum, item) => sum + item.amount, 0);

  // Rekap transaksi 1 hari yang bersangkutan jika success screen aktif
  let dayTransactions = [];
  let totalDaySpent = 0;
  const newBatchIds = new Set();
  if (submittedBatch) {
    submittedBatch.items.forEach(it => {
      if (it.id) newBatchIds.add(it.id);
    });

    const dayTxMap = new Map();
    transactions
      .filter(t => t.date === submittedBatch.date)
      .forEach(t => dayTxMap.set(t.id, t));

    submittedBatch.items.forEach((item, idx) => {
      const id = item.id || `batch-${idx}-${Date.now()}`;
      newBatchIds.add(id);
      dayTxMap.set(id, {
        id,
        date: item.date,
        description: item.description,
        amount: item.amount,
        category: item.category,
        account: item.account,
        created_at: item.created_at || new Date().toISOString()
      });
    });

    dayTransactions = Array.from(dayTxMap.values()).sort((a, b) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return timeB - timeA;
    });

    totalDaySpent = dayTransactions.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
  }

  // Tampilan Sukses AI Chat Sync (tidak auto-close)
  if (submittedBatch) {
    const batchTotal = submittedBatch.items.reduce((s, it) => s + it.amount, 0);
    return (
      <div className="modal-backdrop">
        <div 
          className="glass-panel animate-fade-in" 
          style={{ 
            width: '100%', 
            maxWidth: '600px', 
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
                  {submittedBatch.items.length} Pengeluaran Berhasil Disimpan!
                </h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                  Tersimpan di Supabase • Tanggal: {submittedBatch.date}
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
            {/* Box Ringkasan Transaksi yang Baru Ditambahkan lewat AI Chat */}
            <div style={{
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Transaksi Terbaru ({submittedBatch.items.length} Item)
                </span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}>
                  Rp {batchTotal.toLocaleString('id-ID')}
                </span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '160px', overflowY: 'auto', paddingRight: '0.2rem' }}>
                {submittedBatch.items.map((item, idx) => {
                  const itemTime = item.created_at ? new Date(item.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : null;
                  return (
                    <div 
                      key={item.id || idx} 
                      style={{ 
                        display: 'flex', 
                        flexDirection: 'column',
                        gap: '0.3rem',
                        background: 'rgba(0,0,0,0.3)', 
                        padding: '0.6rem 0.75rem', 
                        borderRadius: '6px',
                        border: '1px solid rgba(16, 185, 129, 0.2)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>
                          {item.description}
                        </span>
                        <span style={{ fontWeight: 700, color: '#ffffff', fontSize: '0.9rem' }}>
                          Rp {Number(item.amount).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', fontSize: '0.725rem', color: 'var(--text-secondary)' }}>
                        <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '0.15rem 0.45rem', borderRadius: '4px' }}>
                          🏦 {item.account}
                        </span>
                        <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '0.15rem 0.45rem', borderRadius: '4px' }}>
                          🏷️ {item.category.split('(')[0].trim()}
                        </span>
                        {itemTime && (
                          <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '0.15rem 0.45rem', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                            <Clock size={11} /> {itemTime}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rekap Seluruh Spending 1 Hari Ini */}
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
                    Semua Pengeluaran Hari Ini ({submittedBatch.date})
                  </span>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {dayTransactions.length} transaksi
                </span>
              </div>

              {/* List Transaksi Hari Ini */}
              <div style={{
                maxHeight: '180px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
                paddingRight: '0.25rem'
              }}>
                {dayTransactions.map((tx, idx) => {
                  const txTime = tx.created_at ? new Date(tx.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';
                  const isCurrent = newBatchIds.has(tx.id);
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

          {/* Action Footer (TIDAK auto-close agar user leluasa membaca) */}
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem', paddingTop: '0.85rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
            <button 
              type="button" 
              onClick={resetForm}
              className="btn btn-secondary"
              style={{ flex: 1, fontSize: '0.85rem' }}
            >
              Ketik Transaksi Lain
            </button>
            <button 
              type="button" 
              onClick={handleClose}
              className="btn btn-primary"
              style={{ flex: 1, fontSize: '0.85rem' }}
            >
              Selesai & Tutup
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop">
      <div 
        className="glass-panel animate-fade-in" 
        style={{ 
          width: '100%', 
          maxWidth: '680px', 
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '1.75rem', 
          background: 'rgba(15, 23, 42, 0.96)', 
          border: '1px solid rgba(139, 92, 246, 0.3)',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6), 0 0 30px rgba(139, 92, 246, 0.15)'
        }}
      >
        {/* Modal Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(139, 92, 246, 0.4)'
            }}>
              <Sparkles size={20} color="#ffffff" />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Gemini AI Quick Chat & Sync
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                Catat pengeluaran santai lewat chat atau paste dari Gemini Web
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab Switcher: Chat Input vs 1-Click Sync Info */}
        <div style={{
          display: 'flex',
          gap: '0.5rem',
          background: 'rgba(0, 0, 0, 0.3)',
          padding: '0.25rem',
          borderRadius: 'var(--radius-md)',
          marginBottom: '1.25rem',
          border: '1px solid rgba(255, 255, 255, 0.05)'
        }}>
          <button
            onClick={() => setActiveSubTab('QUICK_CHAT')}
            style={{
              flex: 1,
              padding: '0.5rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              background: activeSubTab === 'QUICK_CHAT' ? 'var(--primary-color)' : 'transparent',
              color: activeSubTab === 'QUICK_CHAT' ? '#ffffff' : 'var(--text-secondary)',
              fontWeight: 600,
              fontSize: '0.8rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <Send size={14} />
            <span>AI Quick Chat / Paste</span>
          </button>
          <button
            onClick={() => setActiveSubTab('GEMINI_SYNC')}
            style={{
              flex: 1,
              padding: '0.5rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              background: activeSubTab === 'GEMINI_SYNC' ? 'rgba(139, 92, 246, 0.25)' : 'transparent',
              color: activeSubTab === 'GEMINI_SYNC' ? '#a78bfa' : 'var(--text-secondary)',
              fontWeight: 600,
              fontSize: '0.8rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <Sparkles size={14} />
            <span>Cara Sync dari Gemini Web</span>
          </button>
        </div>

        {/* Content Area */}
        <div style={{ flex: 1, overflowY: 'auto', paddingRight: '0.25rem' }}>
          {activeSubTab === 'QUICK_CHAT' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Tanggal & Waktu (Desain selaras dengan tombol Tambah / AddTransactionModal) */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Calendar size={13} color="var(--primary-color)" />
                    <span>Tanggal *</span>
                  </label>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    Jam (Opsional)
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input 
                    type="date"
                    required
                    value={selectedDate}
                    onChange={(e) => handleDateChange(e.target.value)}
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
                    value={defaultTime}
                    onChange={(e) => handleDefaultTimeChange(e.target.value)}
                    placeholder="HH:mm"
                    title="Set jam untuk transaksi hasil chat (opsional)"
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

              {/* Chat Input Textarea */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', fontWeight: 500 }}>
                  Ketik / Paste catatan pengeluaran santai kamu di sini:
                </label>
                <textarea 
                  rows={4}
                  value={inputText}
                  onChange={handleTextChange}
                  placeholder="Contoh:&#10;Kopi lokali 44rb jago jam 14:30&#10;Grab 13.100 jago&#10;Makan padang 30rb mandiri, roti o 30k"
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(0, 0, 0, 0.4)',
                    border: '1px solid rgba(139, 92, 246, 0.3)',
                    color: 'var(--text-primary)',
                    fontSize: '0.875rem',
                    outline: 'none',
                    resize: 'vertical',
                    fontFamily: 'inherit',
                    lineHeight: 1.5
                  }}
                />
                <span style={{ fontSize: '0.725rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                  💡 Tip: AI otomatis membaca nominal, akun, dan waktu. Anda juga bisa langsung memilih/mengubah Rekening, Kategori, atau Jam di daftar bawah!
                </span>
              </div>

              {/* Parsed Items Preview */}
              {parsedItems.length > 0 && (
                <div style={{ marginTop: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <CheckCircle2 size={15} />
                      Terdeteksi {parsedItems.length} Pengeluaran (Total: Rp{totalAmount.toLocaleString('id-ID')})
                    </span>
                    <button
                      onClick={() => setParsedItems([])}
                      style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.725rem', cursor: 'pointer' }}
                    >
                      Hapus Semua
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '220px', overflowY: 'auto', paddingRight: '0.2rem' }}>
                    {parsedItems.map((item, idx) => {
                      let itemTimeVal = '';
                      if (item.created_at) {
                        const d = new Date(item.created_at);
                        itemTimeVal = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                      }
                      return (
                        <div 
                          key={item.id || idx}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.45rem',
                            padding: '0.65rem 0.75rem',
                            background: 'rgba(255, 255, 255, 0.03)',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                            fontSize: '0.8rem'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                            <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>
                              {item.description}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <span style={{ fontWeight: 700, color: '#10b981', fontSize: '0.9rem' }}>
                                Rp{item.amount.toLocaleString('id-ID')}
                              </span>
                              <button
                                onClick={() => handleRemoveItem(idx)}
                                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.2rem' }}
                                title="Hapus item ini"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          {/* Interactive Selectors: Jam, Akun, Kategori */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {/* Waktu Input */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', background: 'rgba(0,0,0,0.3)', padding: '0.15rem 0.35rem', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.06)' }}>
                              <Clock size={11} color="#fbbf24" />
                              <input 
                                type="time"
                                value={itemTimeVal}
                                onChange={(e) => handleUpdateItemField(idx, 'time', e.target.value)}
                                title="Ubah jam transaksi ini"
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#fbbf24',
                                  fontSize: '0.725rem',
                                  fontFamily: 'monospace',
                                  outline: 'none',
                                  padding: '0',
                                  width: '68px',
                                  cursor: 'pointer'
                                }}
                              />
                            </div>

                            {/* Rekening Select */}
                            <select 
                              value={item.account}
                              onChange={(e) => handleUpdateItemField(idx, 'account', e.target.value)}
                              style={{
                                background: 'rgba(0, 0, 0, 0.35)',
                                border: '1px solid rgba(255, 255, 255, 0.08)',
                                borderRadius: '4px',
                                color: '#06b6d4',
                                fontSize: '0.725rem',
                                padding: '0.2rem 0.4rem',
                                outline: 'none',
                                cursor: 'pointer'
                              }}
                            >
                              <option value="Bank Mandiri" style={{ background: '#0f172a', color: '#fff' }}>🏦 Bank Mandiri</option>
                              <option value="Bank Jago" style={{ background: '#0f172a', color: '#fff' }}>🏦 Bank Jago</option>
                              <option value="Tunai / Cash" style={{ background: '#0f172a', color: '#fff' }}>💵 Tunai / Cash</option>
                            </select>

                            {/* Kategori Select */}
                            <select 
                              value={item.category}
                              onChange={(e) => handleUpdateItemField(idx, 'category', e.target.value)}
                              style={{
                                flex: 1,
                                minWidth: '130px',
                                background: 'rgba(0, 0, 0, 0.35)',
                                border: '1px solid rgba(255, 255, 255, 0.08)',
                                borderRadius: '4px',
                                color: '#a78bfa',
                                fontSize: '0.725rem',
                                padding: '0.2rem 0.4rem',
                                outline: 'none',
                                cursor: 'pointer',
                                textOverflow: 'ellipsis',
                                overflow: 'hidden',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {categories.map(c => (
                                <option key={c.name} value={c.name} style={{ background: '#0f172a', color: '#fff' }}>
                                  🏷️ {c.name.split('(')[0].trim()}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Tab: Info & Prompt untuk Gemini Web */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0.5rem 0' }}>
              <div style={{
                background: 'rgba(139, 92, 246, 0.1)',
                border: '1px solid rgba(139, 92, 246, 0.25)',
                borderRadius: 'var(--radius-md)',
                padding: '1rem',
                fontSize: '0.825rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.6
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, color: '#c4b5fd', marginBottom: '0.4rem' }}>
                  <Info size={16} />
                  <span>Cara Mudah Chat di Gemini Web Lalu Sync ke Dashboard:</span>
                </div>
                <ol style={{ paddingLeft: '1.25rem', margin: 0 }}>
                  <li>Buka chat Gemini kamu di <strong>gemini.google.com</strong> seperti biasa.</li>
                  <li>Ketik pengeluaran harianmu dengan santai.</li>
                  <li>Minta Gemini memberikan ringkasan (atau gunakan prompt template di bawah).</li>
                  <li>Copy teks ringkasannya, lalu paste di tab <strong>"AI Quick Chat / Paste"</strong> di aplikasi ini.</li>
                  <li>Klik <strong>Simpan Transaksi</strong> — data otomatis masuk ke Supabase & grafik dashboard!</li>
                </ol>
              </div>

              {/* Template Prompt Card */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', fontWeight: 600 }}>
                  Prompt Template untuk Chat Gemini Web:
                </label>
                <div style={{
                  position: 'relative',
                  background: 'rgba(0, 0, 0, 0.5)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.85rem 1rem',
                  fontSize: '0.8rem',
                  color: 'var(--text-primary)',
                  fontFamily: 'monospace',
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.5
                }}>
                  {geminiPromptTemplate}
                  <button
                    onClick={handleCopyPrompt}
                    style={{
                      position: 'absolute',
                      top: '0.65rem',
                      right: '0.65rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.35rem 0.65rem',
                      borderRadius: 'var(--radius-sm)',
                      background: copiedPrompt ? '#10b981' : 'rgba(255, 255, 255, 0.1)',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '0.725rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {copiedPrompt ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedPrompt ? 'Tersalin!' : 'Salin Prompt'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {activeSubTab === 'QUICK_CHAT' && (
          <div style={{ 
            display: 'flex', 
            justifyContent: 'flex-end', 
            gap: '0.75rem', 
            marginTop: '1.25rem', 
            paddingTop: '1rem', 
            borderTop: '1px solid rgba(255, 255, 255, 0.08)' 
          }}>
            <button 
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              style={{ padding: '0.55rem 1.15rem', fontSize: '0.85rem' }}
            >
              Batal
            </button>
            <button 
              type="button"
              disabled={parsedItems.length === 0 || isSubmitting}
              onClick={handleSaveAll}
              className="btn btn-primary"
              style={{ 
                padding: '0.55rem 1.35rem', 
                fontSize: '0.85rem',
                opacity: parsedItems.length === 0 || isSubmitting ? 0.5 : 1,
                cursor: parsedItems.length === 0 || isSubmitting ? 'not-allowed' : 'pointer',
                background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <Sparkles size={15} />
              <span>{isSubmitting ? 'Menyimpan...' : `Simpan ${parsedItems.length} Transaksi`}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Isi modal dipasang hanya saat terbuka: semua hook berjalan dengan urutan tetap
// dan form selalu mulai bersih setiap kali modal dibuka.
export default function GeminiChatSyncModal(props) {
  return props.isOpen ? <GeminiChatSyncModalContent {...props} /> : null;
}
