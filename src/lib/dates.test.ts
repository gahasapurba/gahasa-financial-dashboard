import { describe, expect, it } from 'vitest';
import { localDateString } from './dates';

describe('localDateString (zona uji Asia/Jakarta)', () => {
  it('pukul 05.30 WIB tetap tanggal hari itu, bukan kemarin (UTC)', () => {
    const d = new Date('2026-11-28T05:30:00+07:00');
    expect(d.toISOString().split('T')[0]).toBe('2026-11-27'); // perilaku lama yang salah
    expect(localDateString(d)).toBe('2026-11-28');
  });
  it('pergantian tahun', () => {
    expect(localDateString(new Date('2027-01-01T00:10:00+07:00'))).toBe('2027-01-01');
  });
});
