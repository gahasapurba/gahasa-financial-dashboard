/**
 * Tanggal lokal perangkat (WIB untuk pemilik) dalam format YYYY-MM-DD.
 *
 * Jangan pakai `new Date().toISOString().split('T')[0]`: itu tanggal UTC, jadi
 * transaksi yang dicatat pukul 00.00–06.59 WIB tersimpan dengan tanggal kemarin.
 */
export function localDateString(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
