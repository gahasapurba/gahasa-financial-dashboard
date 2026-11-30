// Korpus kalimat sintetis untuk menguji parser AI Quick Chat. Bukan isi chat asli.
const items = ['makan padang', 'kopi lokali', 'grab ke kantor', 'subs netflix', 'token pln', 'bobobox malam', 'tiket bioskop xxi', 'roti o', 'laundry', 'ipl apartemen', 'uniqlo kaos', 'kuota telkomsel', '', 'Makan siang di warung'];
const amounts = ['30rb', '44k', '13.100', '13,100', '186.000', '100rb', '5000000', 'Rp 25.500', 'rp15000', '2jt', '1,5jt', '12 ribu', '7', '0', 'Rp. 388.760', '2.5k', '1.000.000'];
const accounts = ['', 'mandiri', 'jago', 'tunai', 'cash', 'via mandiri', 'pakai jago', 'bank mandiri'];
const times = ['', 'jam 14:30', '09:15', 'jam 09.15', 'jam 8 malam', 'jam 7 pagi', 'jam 1 siang', 'jam 3 sore', 'jam 12', '23:59'];
const prefixes = ['', '- ', '* ', '• ', '1. ', '2) '];

export function buildChatCorpus(): string[] {
  const out: string[] = [];
  let n = 0;
  for (const item of items) {
    for (const amount of amounts) {
      for (const account of accounts) {
        const time = times[n % times.length];
        const prefix = prefixes[n % prefixes.length];
        const order = n % 3;
        const parts = order === 0 ? [item, amount, account, time] : order === 1 ? [item, time, amount, account] : [amount, item, account, time];
        out.push(prefix + parts.filter(Boolean).join(' '));
        n++;
      }
    }
  }
  // Masukan multi-baris & dipisah koma
  for (let i = 0; i + 3 < out.length; i += 7) {
    out.push(`${out[i]}\n${out[i + 1]}\n\n${out[i + 2]}`);
    out.push(`${out[i]}, ${out[i + 3]}`);
  }
  out.push('', '   ', 'tanpa angka sama sekali', 'jam 14:30 saja', '1. 2. 3.');
  return out;
}
