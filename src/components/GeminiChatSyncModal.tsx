import { Check, CheckCircle2, Copy, Sparkles, Trash2 } from 'lucide-react';
import { useAiChat, type AiChatProps } from './ai-chat/useAiChat';
import { Alert, Button, Dialog, Field, IconButton, Segmented } from '../ui';
import { CategoryIcon, categoryInfo, dayLabel, Money, timeLabel } from '../features/common';
import { localDateString } from '../lib/dates';

const ACCOUNTS = ['Bank Mandiri', 'Bank Jago', 'Tunai / Cash'];

/**
 * AI Quick Chat: ketik/tempel catatan santai → dibaca otomatis (lib/chatParser)
 * → periksa & ubah → simpan sekaligus. Logika di ai-chat/useAiChat.
 */
function AiChatDialog(props: AiChatProps) {
  const c = useAiChat(props);
  const today = localDateString();

  if (c.submittedBatch) {
    const ids = c.newBatchIds;
    return (
      <Dialog
        open
        onClose={c.handleClose}
        size="md"
        title={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={20} color="var(--accent)" aria-hidden="true" />{c.submittedBatch.items.length} transaksi tersimpan</span>}
        description={<>Total <Money value={c.batchTotal} /> · {dayLabel(c.submittedBatch.date, today)}</>}
        footer={<>
          <Button onClick={c.resetForm}>Ketik lagi</Button>
          <Button variant="primary" onClick={c.handleClose}>Selesai</Button>
        </>}
      >
        <div className="gf-day" style={{ paddingTop: 0 }}><span>Pengeluaran hari itu ({c.dayTransactions.length})</span><span className="gf-day-total">Total <Money value={c.totalDaySpent} /></span></div>
        <ul style={{ listStyle: 'none', maxHeight: 320, overflow: 'auto' }}>
          {c.dayTransactions.map(t => (
            <li key={t.id} className="gf-asset-row" style={{ gridTemplateColumns: 'minmax(0,1fr) auto', background: ids.has(t.id) ? 'var(--accent-soft)' : undefined, borderRadius: 8, paddingInline: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div className="gf-tx-desc" style={{ fontSize: 13 }}>{t.description}{ids.has(t.id) && <span className="gf-sr"> (baru)</span>}</div>
                <div className="gf-tx-meta">{timeLabel(t.created_at) || '—'} · {categoryInfo(t.category).label} · {t.account || 'Bank Jago'}</div>
              </div>
              <div className="gf-tx-amount" style={{ fontSize: 13 }}><Money value={t.amount} signed="-" /></div>
            </li>
          ))}
        </ul>
      </Dialog>
    );
  }

  const quick = c.activeSubTab === 'QUICK_CHAT';
  return (
    <Dialog
      open
      onClose={c.onClose}
      dismissible={!c.isSubmitting}
      size="lg"
      title={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Sparkles size={18} color="var(--accent)" aria-hidden="true" />AI Chat</span>}
      description="Ketik pengeluaran dengan bahasa santai atau tempel ringkasan dari Gemini. Nominal, rekening, jam, dan kategori dibaca otomatis."
      initialFocus="textarea"
      footer={quick ? <>
        <Button variant="ghost" onClick={c.onClose} disabled={c.isSubmitting}>Batal</Button>
        <Button variant="primary" onClick={c.handleSaveAll} loading={c.isSubmitting} disabled={c.parsedItems.length === 0}>
          Simpan {c.parsedItems.length > 0 ? `${c.parsedItems.length} transaksi` : ''}
        </Button>
      </> : <Button variant="primary" onClick={() => c.setActiveSubTab('QUICK_CHAT')}>Mulai mengetik</Button>}
    >
      <div style={{ marginBottom: 16 }}>
        <Segmented label="Mode" value={c.activeSubTab} onChange={c.setActiveSubTab} options={[{ value: 'QUICK_CHAT', label: 'Ketik / tempel' }, { value: 'GEMINI_SYNC', label: 'Cara sync dari Gemini' }]} />
      </div>

      {quick ? (
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="gf-grid-2" style={{ gap: 12 }}>
            <Field label="Tanggal">
              <input type="date" className="gf-input" value={c.selectedDate} onChange={(e) => c.handleDateChange(e.target.value || today)} />
            </Field>
            <Field label="Jam untuk semua item (opsional)" hint="Jam yang ditulis di teks tetap dipakai">
              <input type="time" className="gf-input" value={c.defaultTime} onChange={(e) => c.handleDefaultTimeChange(e.target.value)} />
            </Field>
          </div>
          <Field label="Catatan pengeluaran" hint="Satu baris atau dipisah koma per item. Contoh: “Kopi 44rb jago jam 14:30”, “Grab 13.100 mandiri”.">
            <textarea className="gf-textarea" value={c.inputText} onChange={c.handleTextChange} placeholder={'Kopi lokali 44rb jago jam 14:30\nGrab 13.100 jago\nMakan padang 30rb mandiri, roti o 30k'} rows={4} />
          </Field>

          {c.inputText.trim() && c.parsedItems.length === 0 && (
            <Alert tone="info">Belum ada nominal yang terbaca. Tulis angka seperti “25rb”, “13.100”, atau “2jt”.</Alert>
          )}

          {c.parsedItems.length > 0 && (
            <section aria-labelledby="parsed-title">
              <div className="gf-day" style={{ paddingTop: 4 }}>
                <span id="parsed-title">Terbaca {c.parsedItems.length} item <span className="gf-day-total">· <Money value={c.totalAmount} /></span></span>
                <button type="button" className="gf-btn gf-btn--ghost gf-btn--sm" onClick={() => c.setParsedItems([])}>Hapus semua</button>
              </div>
              <ul style={{ listStyle: 'none', display: 'grid', gap: 10 }}>
                {c.parsedItems.map((it, idx) => (
                  <li key={it.id} className="gf-pocket" style={{ display: 'grid', gap: 10 }}>
                    <div className="gf-tx" style={{ borderTop: 0, padding: 0, gridTemplateColumns: '36px minmax(0,1fr) auto' }}>
                      <CategoryIcon category={it.category} />
                      <div style={{ minWidth: 0 }}>
                        <div className="gf-tx-desc">{it.description}</div>
                      </div>
                      <div className="gf-tx-right">
                        <div className="gf-tx-amount"><Money value={it.amount} /></div>
                        <IconButton size="sm" label={`Buang ${it.description}`} icon={<Trash2 size={14} />} onClick={() => c.handleRemoveItem(idx)} />
                      </div>
                    </div>
                    <div className="gf-ai-item">
                      <label className="gf-sr" htmlFor={`ai-time-${idx}`}>Jam {it.description}</label>
                      <input id={`ai-time-${idx}`} type="time" className="gf-input gf-select--sm" value={timeLabel(it.created_at).replace('.', ':')} onChange={(e) => c.handleUpdateItemField(idx, 'time', e.target.value)} />
                      <label className="gf-sr" htmlFor={`ai-acc-${idx}`}>Rekening {it.description}</label>
                      <select id={`ai-acc-${idx}`} className="gf-select gf-select--sm" value={it.account} onChange={(e) => c.handleUpdateItemField(idx, 'account', e.target.value)}>
                        {ACCOUNTS.map(a => <option key={a} value={a}>{a}</option>)}
                      </select>
                      <label className="gf-sr" htmlFor={`ai-cat-${idx}`}>Kategori {it.description}</label>
                      <select id={`ai-cat-${idx}`} className="gf-select gf-select--sm" value={it.category} onChange={(e) => c.handleUpdateItemField(idx, 'category', e.target.value)}>
                        {c.categories.map(cat => <option key={cat.name} value={cat.name}>{categoryInfo(cat.name).label}</option>)}
                      </select>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          <ol className="gf-steps">
            <li>Buka <strong>gemini.google.com</strong> dan ketik pengeluaran harianmu seperti biasa.</li>
            <li>Minta Gemini merangkumnya dengan prompt di bawah.</li>
            <li>Salin ringkasannya, lalu tempel di mode <strong>Ketik / tempel</strong>.</li>
            <li>Periksa hasilnya, lalu tekan <strong>Simpan</strong>.</li>
          </ol>
          <div className="gf-field">
            <span className="gf-label">Prompt untuk Gemini</span>
            <pre className="gf-pre">{c.geminiPromptTemplate}</pre>
            <div><Button size="sm" icon={c.copiedPrompt ? <Check size={14} /> : <Copy size={14} />} onClick={c.handleCopyPrompt} aria-live="polite">{c.copiedPrompt ? 'Tersalin' : 'Salin prompt'}</Button></div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

// Isi dipasang hanya saat terbuka: form selalu mulai bersih.
export default function GeminiChatSyncModal(props: AiChatProps) {
  return props.isOpen ? <AiChatDialog {...props} /> : null;
}
