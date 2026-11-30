import { describe, expect, it } from 'vitest';
import { buildCsv, buildXlsx, crc32 } from './xlsx';

/** Pembaca ZIP "stored" sederhana untuk memeriksa isi .xlsx. */
function unzip(buf: Uint8Array): Record<string, string> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const out: Record<string, string> = {};
  let p = 0;
  const dec = new TextDecoder();
  while (dv.getUint32(p, true) === 0x04034b50) {
    const size = dv.getUint32(p + 18, true);
    const nameLen = dv.getUint16(p + 26, true);
    const crc = dv.getUint32(p + 14, true);
    const name = dec.decode(buf.subarray(p + 30, p + 30 + nameLen));
    const data = buf.subarray(p + 30 + nameLen, p + 30 + nameLen + size);
    expect(crc32(data)).toBe(crc);
    out[name] = dec.decode(data);
    p += 30 + nameLen + size;
  }
  return out;
}

describe('xlsx', () => {
  it('crc32 benar', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('berisi workbook, styles, dan sheet dengan angka & teks', () => {
    const files = unzip(buildXlsx([
      { name: 'Transaksi', rows: [['Tanggal', 'Deskripsi', 'Nominal'], ['2026-11-20', 'Kopi <susu> & roti', 28000]], widths: [12, 30, 14] },
      { name: 'Rekap: 2026/11', rows: [['Bulan', 'Total'], ['November', 1]] },
    ]));
    expect(Object.keys(files)).toEqual(expect.arrayContaining(['[Content_Types].xml', 'xl/workbook.xml', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']));
    expect(files['xl/worksheets/sheet1.xml']).toContain('<c r="C2" s="2"><v>28000</v></c>');
    expect(files['xl/worksheets/sheet1.xml']).toContain('Kopi &lt;susu&gt; &amp; roti');
    expect(files['xl/workbook.xml']).toContain('name="Rekap  2026 11"');
  });
});

describe('csv', () => {
  it('BOM, kutip, dan pencegahan formula', () => {
    const csv = buildCsv([['a', 'b,c'], ['"x"', '=SUM(A1)'], [1500, null]]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toBe('﻿a,"b,c"\r\n"""x""",\'=SUM(A1)\r\n1500,\r\n');
  });
});
