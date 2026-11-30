import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_RULES, EXPENSE_KEYS, SAVINGS_KEYS, SAVINGS_LABELS, expensePct, savingsPct, validateRules,
  type AllocationRules, type ExpenseKey, type SavingsKey,
} from '../../lib/allocation';
import { buildBudgetUpdate, totalIncomeOf } from '../../lib/budget';
import { useSaveAllocationRules } from '../../lib/queries';
import type { BudgetMonth, BudgetUpdate } from '../../types/models';
import { useToast } from '../../app/ToastContext';
import { Alert, Button, Dialog } from '../../ui';
import { EXPENSE_GROUPS, MONTHS_ID } from '../common';

interface Props {
  open: boolean;
  onClose: () => void;
  rules: AllocationRules;
  currentBudget: Partial<BudgetMonth> & { year: number; month: number };
  onSaveBudget: (year: number, month: number, update: BudgetUpdate) => Promise<unknown>;
}

const toStr = (n: number) => String(n);

/** Atur persentase alokasi income, porsi emas, dan ambang peringatan. */
export default function AllocationRulesDialog({ open, onClose, rules, currentBudget, onSaveBudget }: Props) {
  const save = useSaveAllocationRules();
  const notify = useToast();
  const [form, setForm] = useState<Record<string, string>>({});
  const [recalc, setRecalc] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = (r: AllocationRules) => {
    const f: Record<string, string> = { goldShare: toStr(r.goldShare), alertThreshold: toStr(r.alertThreshold) };
    SAVINGS_KEYS.forEach(k => { f[k] = toStr(r.savings[k]); });
    EXPENSE_KEYS.forEach(k => { f[k] = toStr(r.expenses[k]); });
    setForm(f);
  };
  useEffect(() => { if (open) { load(rules); setError(''); setRecalc(totalIncomeOf(currentBudget) > 0); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const num = (k: string) => Number((form[k] ?? '').replace(',', '.'));
  const draft: AllocationRules = {
    savings: Object.fromEntries(SAVINGS_KEYS.map(k => [k, num(k)])) as Record<SavingsKey, number>,
    expenses: Object.fromEntries(EXPENSE_KEYS.map(k => [k, num(k)])) as Record<ExpenseKey, number>,
    goldShare: num('goldShare'),
    alertThreshold: num('alertThreshold'),
  };
  const errors = validateRules(draft);
  const sTotal = savingsPct(draft);
  const eTotal = expensePct(draft);
  const total = Math.round((sTotal + eTotal) * 100) / 100;
  const income = totalIncomeOf(currentBudget);
  const monthLabel = `${MONTHS_ID[currentBudget.month - 1]} ${currentBudget.year}`;

  const submit = async () => {
    if (errors.length) { setError(errors.join(' ')); return; }
    setBusy(true); setError('');
    try {
      await save.mutateAsync(draft);
      if (recalc && income > 0) {
        await onSaveBudget(currentBudget.year, currentBudget.month,
          buildBudgetUpdate(Number(currentBudget.monthly_salary || 0), Number(currentBudget.bonus_allowance || 0), currentBudget.notes || '', draft));
      }
      notify(recalc && income > 0 ? `Aturan disimpan & alokasi ${monthLabel} dihitung ulang.` : 'Aturan alokasi disimpan.', 'success');
      onClose();
    } catch (e) {
      setError((e as Error)?.message || 'Gagal menyimpan aturan.');
    } finally {
      setBusy(false);
    }
  };

  const input = (k: string, label: string, hint?: string) => (
    <div className="gf-rule-row" key={k}>
      <label htmlFor={`rule-${k}`}>{label}{hint && <span className="gf-hint"> · {hint}</span>}</label>
      <div className="gf-pct">
        <input id={`rule-${k}`} className="gf-input" inputMode="decimal" value={form[k] ?? ''} onChange={(e) => setForm(f => ({ ...f, [k]: e.target.value.replace(/[^\d.,]/g, '') }))} />
        <span aria-hidden="true">%</span>
      </div>
    </div>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!busy}
      size="md"
      title="Atur alokasi income"
      description="Berlaku setiap kali income suatu bulan disimpan. Bulan yang sudah tersimpan tidak berubah kecuali dihitung ulang."
      footer={<>
        <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={() => load(DEFAULT_RULES)} disabled={busy}>Bawaan</Button>
        <Button variant="primary" onClick={submit} loading={busy}>Simpan aturan</Button>
      </>}
    >
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} style={{ display: 'grid', gap: 16 }}>
        <fieldset className="gf-rule-group">
          <legend>Tabungan & investasi <strong className="gf-num">{sTotal.toLocaleString('id-ID')}%</strong></legend>
          {SAVINGS_KEYS.map(k => input(k, SAVINGS_LABELS[k]))}
        </fieldset>
        <fieldset className="gf-rule-group">
          <legend>Limit belanja <strong className="gf-num">{eTotal.toLocaleString('id-ID')}%</strong></legend>
          {EXPENSE_GROUPS.map(g => input(g.key, g.label, g.desc))}
        </fieldset>
        <div className={`gf-alert ${total === 100 ? 'gf-alert--success' : 'gf-alert--danger'}`} role="status">
          Total {total.toLocaleString('id-ID')}% {total === 100 ? '— pas.' : '— harus tepat 100%.'}
        </div>
        <fieldset className="gf-rule-group">
          <legend>Lainnya</legend>
          {input('goldShare', 'Porsi emas dari investasi', 'sisanya saham & reksadana')}
          {input('alertThreshold', 'Peringatan saat kategori terpakai', '50–100%')}
        </fieldset>
        {income > 0 && (
          <label className="gf-check">
            <input type="checkbox" checked={recalc} onChange={(e) => setRecalc(e.target.checked)} />
            Hitung ulang alokasi {monthLabel} dengan aturan baru
          </label>
        )}
        {error && <Alert tone="danger">{error}</Alert>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
