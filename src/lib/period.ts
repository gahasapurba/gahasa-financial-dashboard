/**
 * Periode buku keuangan (tahun + bulan) dan sinkronisasinya dengan URL.
 *
 * Siklus gajian: mulai tanggal 25, periode default otomatis pindah ke bulan
 * berikutnya (25 Okt → November; 25 Des → Januari tahun berikutnya).
 */

export const YEAR_OPTIONS = [2024, 2025, 2026, 2027, 2028, 2029, 2030] as const;
export const PAYDAY_CUTOFF = 25;

export interface Period {
  year: number;
  month: number; // 1..12
}

export function getDefaultFinancialPeriod(now: Date = new Date()): Period {
  let month = now.getMonth(); // 0..11
  let year = now.getFullYear();
  if (now.getDate() >= PAYDAY_CUTOFF) {
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }
  return { year, month: month + 1 };
}

/** Baca ?tahun=&bulan= dari URL; nilai kosong/tidak valid memakai periode default. */
export function periodFromSearch(params: URLSearchParams, fallback: Period): Period {
  const y = Number(params.get('tahun'));
  const m = Number(params.get('bulan'));
  return {
    year: Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : fallback.year,
    month: Number.isInteger(m) && m >= 1 && m <= 12 ? m : fallback.month,
  };
}

/** Tulis periode ke URL; periode default tidak ditulis agar URL tetap bersih. */
export function periodToSearch(params: URLSearchParams, period: Period, fallback: Period): URLSearchParams {
  const next = new URLSearchParams(params);
  if (period.year === fallback.year) next.delete('tahun'); else next.set('tahun', String(period.year));
  if (period.month === fallback.month) next.delete('bulan'); else next.set('bulan', String(period.month));
  return next;
}

/** Tahun & bulan dari kolom `date` (YYYY-MM-DD) tanpa konversi zona waktu. */
export function datePeriod(date: string): Period {
  return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
}
