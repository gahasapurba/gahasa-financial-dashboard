import { describe, expect, it } from 'vitest';
import { dayLabel, daySpendingTitle } from './common';

describe('daySpendingTitle', () => {
  const today = '2026-12-01';
  it('hari ini (bukan "hari itu")', () => expect(daySpendingTitle('2026-12-01', today)).toBe('Pengeluaran hari ini'));
  it('kemarin, termasuk lintas bulan', () => {
    expect(daySpendingTitle('2026-11-30', today)).toBe('Pengeluaran kemarin');
    expect(daySpendingTitle('2026-12-31', '2027-01-01')).toBe('Pengeluaran kemarin');
  });
  it('tanggal lain memakai nama hari & tanggal', () => {
    const t = daySpendingTitle('2026-11-27', today);
    expect(t.startsWith('Pengeluaran ')).toBe(true);
    expect(t).toContain('27');
    expect(t).not.toMatch(/hari itu|hari ini|kemarin/);
  });
  it('dayLabel tetap sama seperti sebelumnya', () => {
    expect(dayLabel('2026-12-01', today).startsWith('Hari ini · ')).toBe(true);
    expect(dayLabel('2026-11-30', today).startsWith('Kemarin · ')).toBe(true);
  });
});
