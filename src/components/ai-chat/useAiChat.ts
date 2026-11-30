import { useState, type ChangeEvent } from 'react';
import confetti from 'canvas-confetti';
import { useToast } from '../../app/ToastContext';
import { parseNaturalLanguageExpenses, type ParsedExpense } from '../../lib/chatParser';
import { localDateString } from '../../lib/dates';
import type { Category, Transaction, TransactionInput } from '../../types/models';

export interface AiChatProps {
  isOpen: boolean;
  onClose: () => void;
  onBatchAdd: (list: TransactionInput[]) => Promise<Transaction[]>;
  categories?: Category[];
  transactions?: Transaction[];
}

type SubTab = 'QUICK_CHAT' | 'GEMINI_SYNC';
interface DayRow { id: string; date: string; description: string; amount: number; category: string; account: string | null; created_at: string }

// Template prompt yang bisa disalin ke Gemini Web
export const GEMINI_PROMPT_TEMPLATE = `Halo Gemini, tolong rekap semua pengeluaran saya hari ini dalam format baris teks sederhana per item:
[Nama Pengeluaran] [Nominal] [Akun: Mandiri/Jago]
Contoh:
Kopi Lokali 44rb jago
Grab Bike 13.100 jago
Netlify 92rb mandiri`;

/** State & aksi modal AI Quick Chat (dipisah dari tampilan). */
export function useAiChat({ onClose, onBatchAdd, categories = [], transactions = [] }: AiChatProps) {
  const notify = useToast();
  const todayStr = localDateString();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [defaultTime, setDefaultTime] = useState('');
  const [inputText, setInputText] = useState('');
  const [parsedItems, setParsedItems] = useState<ParsedExpense[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('QUICK_CHAT');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedBatch, setSubmittedBatch] = useState<{ items: (ParsedExpense | Transaction)[]; date: string } | null>(null);

  const geminiPromptTemplate = GEMINI_PROMPT_TEMPLATE;

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setInputText(text);
    const results = parseNaturalLanguageExpenses(text, selectedDate);
    // Waktu default dari selector diterapkan ke semua item
    if (defaultTime) {
      const [h, m] = defaultTime.split(':');
      results.forEach((it, idx) => {
        const d = new Date(selectedDate);
        d.setHours(Number(h), Number(m), idx, 0);
        it.created_at = d.toISOString();
      });
    }
    setParsedItems(results);
  };

  const handleDateChange = (newDate: string) => {
    setSelectedDate(newDate);
    setParsedItems(prev => prev.map(p => {
      let created_at = p.created_at;
      if (p.created_at) {
        const oldD = new Date(p.created_at);
        const newD = new Date(newDate);
        newD.setHours(oldD.getHours(), oldD.getMinutes(), oldD.getSeconds(), 0);
        created_at = newD.toISOString();
      }
      return { ...p, date: newDate, created_at };
    }));
  };

  const handleDefaultTimeChange = (newTime: string) => {
    setDefaultTime(newTime);
    if (!newTime) return;
    const [h, m] = newTime.split(':');
    setParsedItems(prev => prev.map((it, idx) => {
      const d = new Date(selectedDate);
      d.setHours(Number(h), Number(m), idx, 0);
      return { ...it, created_at: d.toISOString() };
    }));
  };

  const handleUpdateItemField = (index: number, field: keyof ParsedExpense | 'time', value: string) => {
    setParsedItems(prev => prev.map((item, idx) => {
      if (idx !== index) return item;
      if (field === 'time') {
        if (!value) return item;
        const [h, m] = value.split(':');
        const d = new Date(item.date || selectedDate);
        d.setHours(Number(h), Number(m), idx, 0);
        return { ...item, created_at: d.toISOString() };
      }
      return { ...item, [field]: value };
    }));
  };

  const handleRemoveItem = (index: number) => setParsedItems(prev => prev.filter((_, i) => i !== index));
  /** Kosongkan teks & hasil baca sekaligus (dulu teks tertinggal sehingga muncul pesan "belum terbaca"). */
  const clearAll = () => { setInputText(''); setParsedItems([]); };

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
      // id lokal hanya untuk daftar pratinjau; database membuat id sendiri.
      const savedList = await onBatchAdd(parsedItems.map(({ id: _id, ...rest }) => rest));
      try {
        confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 }, zIndex: 9999 });
      } catch (e) {
        console.error('Confetti error:', e);
      }
      const realItems = savedList && savedList.length > 0 ? savedList : parsedItems;
      setSubmittedBatch({ items: [...realItems], date: selectedDate });
      setInputText('');
      setParsedItems([]);
    } catch (err) {
      console.error('Gagal menyimpan transaksi:', err);
      notify((err as Error)?.message || 'Gagal menyimpan transaksi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalAmount = parsedItems.reduce((sum, item) => sum + item.amount, 0);

  // Rekap transaksi 1 hari yang bersangkutan saat layar sukses aktif
  let dayTransactions: DayRow[] = [];
  let totalDaySpent = 0;
  let batchTotal = 0;
  const newBatchIds = new Set<string>();
  if (submittedBatch) {
    submittedBatch.items.forEach(it => { if (it.id) newBatchIds.add(it.id); });
    const dayTxMap = new Map<string, DayRow>();
    transactions
      .filter(t => t.date === submittedBatch.date)
      .forEach(t => dayTxMap.set(t.id, { ...t, account: t.account, created_at: t.created_at || '' }));
    submittedBatch.items.forEach((item, idx) => {
      const id = item.id || `batch-${idx}-${Date.now()}`;
      newBatchIds.add(id);
      dayTxMap.set(id, {
        id,
        date: item.date,
        description: item.description,
        amount: Number(item.amount),
        category: item.category,
        account: item.account,
        created_at: item.created_at || new Date().toISOString(),
      });
    });
    dayTransactions = Array.from(dayTxMap.values()).sort((a, b) => {
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
      return tb - ta;
    });
    totalDaySpent = dayTransactions.reduce((acc, cur) => acc + Number(cur.amount || 0), 0);
    batchTotal = submittedBatch.items.reduce((s, it) => s + Number(it.amount), 0);
  }

  return {
    categories, transactions, todayStr, onClose, setParsedItems, clearAll,
    selectedDate, setSelectedDate, defaultTime, inputText, parsedItems, activeSubTab, setActiveSubTab,
    copiedPrompt, isSubmitting, submittedBatch, geminiPromptTemplate,
    handleTextChange, handleDateChange, handleDefaultTimeChange, handleUpdateItemField, handleRemoveItem,
    handleCopyPrompt, resetForm, handleClose, handleSaveAll,
    totalAmount, dayTransactions, totalDaySpent, newBatchIds, batchTotal,
  };
}

export type AiChat = ReturnType<typeof useAiChat>;
