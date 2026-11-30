import { describe, expect, it } from 'vitest';
import { datePeriod, getDefaultFinancialPeriod, periodFromSearch, periodToSearch } from './period';

describe('periode default (siklus gajian tanggal 25)', () => {
  it('sebelum tanggal 25 tetap bulan berjalan', () => {
    expect(getDefaultFinancialPeriod(new Date(2026, 10, 24, 23, 59))).toEqual({ year: 2026, month: 11 });
  });
  it('mulai tanggal 25 pindah ke bulan berikutnya', () => {
    expect(getDefaultFinancialPeriod(new Date(2026, 9, 25))).toEqual({ year: 2026, month: 11 });
    expect(getDefaultFinancialPeriod(new Date(2026, 10, 28))).toEqual({ year: 2026, month: 12 });
  });
  it('25 Desember → Januari tahun berikutnya', () => {
    expect(getDefaultFinancialPeriod(new Date(2026, 11, 25))).toEqual({ year: 2027, month: 1 });
  });
});

describe('periode di URL', () => {
  const fb = { year: 2026, month: 12 };
  it('membaca nilai valid & mengabaikan yang tidak valid', () => {
    expect(periodFromSearch(new URLSearchParams('tahun=2025&bulan=3'), fb)).toEqual({ year: 2025, month: 3 });
    expect(periodFromSearch(new URLSearchParams('tahun=abc&bulan=13'), fb)).toEqual(fb);
    expect(periodFromSearch(new URLSearchParams(''), fb)).toEqual(fb);
  });
  it('tidak menulis periode default ke URL', () => {
    expect(periodToSearch(new URLSearchParams('x=1'), fb, fb).toString()).toBe('x=1');
    expect(periodToSearch(new URLSearchParams(), { year: 2026, month: 11 }, fb).toString()).toBe('bulan=11');
  });
  it('datePeriod membaca string tanggal apa adanya', () => {
    expect(datePeriod('2026-12-01')).toEqual({ year: 2026, month: 12 });
  });
});
