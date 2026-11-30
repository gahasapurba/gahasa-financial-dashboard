import { useEffect, useState } from 'react';
import { buildBudgetUpdate } from '../../lib/budget';
import { DEFAULT_RULES, expensePct, pctLabel, savingsPct, type AllocationRules } from '../../lib/allocation';
import { formatIDR } from '../../lib/dataStore';
import type { BudgetMonth, BudgetUpdate } from '../../types/models';
import { Alert, Button, Dialog, Field } from '../../ui';
import { MONTHS_ID } from '../common';

interface Props {
  open: boolean;
  onClose: () => void;
  budget: Partial<BudgetMonth> & { year: number; month: number };
  onSave: (year: number, month: number, update: BudgetUpdate) => Promise<unknown>;
  rules?: AllocationRules;
}

const toInput = (v: unknown) => (Number(v) ? String(Math.round(Number(v))) : '');

/** Ubah gaji, bonus, dan keterangan; alokasi 35/65 dihitung ulang otomatis. */
export default function IncomeDialog({ open, onClose, budget, onSave, rules = DEFAULT_RULES }: Props) {
  const sp = savingsPct(rules);
  const ep = expensePct(rules);
  const [salary, setSalary] = useState('');
  const [bonus, setBonus] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSalary(toInput(budget.monthly_salary));
    setBonus(toInput(budget.bonus_allowance));
    setNotes(budget.notes || '');
    setError('');
  }, [open, budget]);

  const s = Number(salary || 0);
  const b = Number(bonus || 0);
  const invalid = !Number.isFinite(s) || !Number.isFinite(b) || s < 0 || b < 0;
  const total = invalid ? 0 : s + b;

  const save = async () => {
    if (invalid) { setError('Gaji dan bonus harus berupa angka ≥ 0.'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave(budget.year, budget.month, buildBudgetUpdate(s, b, notes.trim(), rules));
      onClose();
    } catch (err) {
      // Dialog tetap terbuka agar isian tidak hilang dan bisa dicoba lagi.
      setError((err as Error)?.message || 'Gagal menyimpan. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={`Ubah income ${MONTHS_ID[budget.month - 1]} ${budget.year}`}
      description={`Alokasi tabungan (${pctLabel(sp)}) dan limit belanja (${pctLabel(ep)}) dihitung ulang otomatis dari total income.`}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={saving}>Batal</Button>
        <Button variant="primary" onClick={save} loading={saving}>Simpan</Button>
      </>}
    >
      <form onSubmit={(e) => { e.preventDefault(); save(); }} style={{ display: 'grid', gap: 14 }}>
        <div className="gf-grid-2" style={{ gap: 12 }}>
          <Field label="Gaji pokok">
            {(p) => <div className="gf-money"><span aria-hidden="true">Rp</span><input {...p} className="gf-input" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value.replace(/\D/g, ''))} placeholder="0" /></div>}
          </Field>
          <Field label="Bonus / lembur / THR">
            {(p) => <div className="gf-money"><span aria-hidden="true">Rp</span><input {...p} className="gf-input" inputMode="numeric" value={bonus} onChange={(e) => setBonus(e.target.value.replace(/\D/g, ''))} placeholder="0" /></div>}
          </Field>
        </div>
        <Field label="Keterangan (opsional)" hint='Misal: "Bonus project Q1", "THR Lebaran"'>
          <input className="gf-input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} />
        </Field>
        <div className="gf-alert" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>Total income</span>
          <strong className="gf-num">{formatIDR(total)}</strong>
          <span className="gf-muted" style={{ width: '100%', fontSize: 12 }}>
            Tabungan {pctLabel(sp)} <span className="gf-num">{formatIDR(Math.round((total * sp) / 100))}</span> · Limit belanja {pctLabel(ep)} <span className="gf-num">{formatIDR(Math.round((total * ep) / 100))}</span>
          </span>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
