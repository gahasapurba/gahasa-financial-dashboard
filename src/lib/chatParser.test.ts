import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseNaturalLanguageExpenses } from './chatParser';
import { buildChatCorpus } from './__fixtures__/chatCorpus';
import legacy from './__fixtures__/chatParser.legacy-hashes.json';

// Keluaran parser versi lama (GeminiChatSyncModal.jsx sebelum Fase 2) direkam
// sebagai hash per kasus dengan waktu 2026-11-20T03:00Z, zona Asia/Jakarta,
// dan ID berurutan "id-1", "id-2", ...
const NOW = Date.parse('2026-11-20T03:00:00Z');

function run(text: string) {
  let n = 0;
  return parseNaturalLanguageExpenses(text, '2026-11-20', { now: () => NOW, newId: () => `id-${++n}` });
}

describe('parser AI Quick Chat', () => {
  it('zona waktu uji = Asia/Jakarta', () => {
    expect(new Date('2026-11-20T00:00:00').toISOString()).toBe('2026-11-19T17:00:00.000Z');
  });

  it(`identik dengan parser lama untuk ${legacy.cases} kalimat`, () => {
    const corpus = buildChatCorpus();
    expect(corpus.length).toBe(legacy.cases);
    const mismatches: string[] = [];
    let items = 0;
    corpus.forEach((text, i) => {
      const out = run(text);
      items += out.length;
      // Parser lama menyertakan is_completed: true (kolom dihapus 1 Des 2026, migrasi
      // 20261201030000). Sisipkan kembali di posisi semula agar hash tetap sebanding.
      const legacyShape = out.map(({ created_at, ...rest }) => ({ ...rest, is_completed: true, created_at }));
      const h = createHash('sha256').update(JSON.stringify(legacyShape)).digest('hex').slice(0, 16);
      if (h !== legacy.hashes[i]) mismatches.push(`${JSON.stringify(text)} → ${JSON.stringify(out)}`);
    });
    expect(mismatches.slice(0, 5)).toEqual([]);
    expect(items).toBe(legacy.items);
  });

  it('contoh yang mudah dibaca', () => {
    const [a, b] = run('Kopi lokali 44rb jago jam 14:30\nGrab 13.100 mandiri');
    expect(a).toMatchObject({ description: 'Kopi lokali', amount: 44000, account: 'Bank Jago', created_at: '2026-11-20T07:30:00.000Z' });
    expect(b).toMatchObject({ description: 'Grab', amount: 13100, account: 'Bank Mandiri' });
    expect(run('subs netflix 186.000')[0]).toMatchObject({ category: 'Subscriptions (11%)', account: 'Bank Mandiri', amount: 186000 });
    expect(run('token pln 100rb')[0]).toMatchObject({ category: 'Housing (21%)', amount: 100000 });
    expect(run('tanpa angka')).toEqual([]);
  });
});
