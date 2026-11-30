/**
 * Parser pengeluaran bahasa santai (Indonesia/Inggris) untuk AI Quick Chat.
 * Contoh:
 * - "makan padang 30rb mandiri, kopi lokali 44k jago"
 * - "transport grab 13.100 jago"
 * - "subs netflix 186.000 mandiri"
 * - "token pln 100rb mandiri"
 *
 * Logika dipindah apa adanya dari GeminiChatSyncModal (Fase 2); kesetaraannya
 * dijaga oleh chatParser.test.ts terhadap rekaman keluaran versi lama.
 */

import { localDateString } from './dates';

export const DEFAULT_CATEGORY = 'Daily Needs (Foods, Drinks, Utilities, Supplies, Transportations, etc) (25%)';

export interface ParsedExpense {
  id: string;
  date: string;
  description: string;
  amount: number;
  category: string;
  account: string;
  is_completed: true;
  created_at: string;
}

const SUBSCRIPTION_WORDS = ['subs', 'netflix', 'spotify', 'disney', 'kuota', 'telkomsel', 'microsoft', 'google suite', 'icloud', 'gemini', 'fomo', 'scribd', 'netlify'];
const HOUSING_WORDS = ['bobobox', 'hotel', 'penginapan', 'kost', 'ipl', 'token', 'pln', 'listrik', 'wifi'];
const SHOPPING_WORDS = ['cinepolis', 'xxi', 'karaoke', 'funworld', 'bioskop', 'uniqlo', 'sepatu', 'baju', 'tokopedia', 'shopee', 'tiket', 'laptop'];
const MANDIRI_HINTS = ['subs', 'hotel', 'bobobox', 'token', 'ipl'];

const includesAny = (s: string, words: string[]) => words.some(w => s.includes(w));

export function detectCategory(description: string): string {
  const d = description.toLowerCase();
  if (includesAny(d, SUBSCRIPTION_WORDS)) return 'Subscriptions (11%)';
  if (includesAny(d, HOUSING_WORDS)) return 'Housing (21%)';
  if (includesAny(d, SHOPPING_WORDS)) return 'Shopping (8%)';
  return DEFAULT_CATEGORY;
}

export function detectAccount(line: string): string {
  const lower = line.toLowerCase();
  if (lower.includes('tunai') || lower.includes('cash')) return 'Tunai / Cash';
  if (lower.includes('mandiri')) return 'Bank Mandiri';
  if (lower.includes('jago')) return 'Bank Jago';
  if (includesAny(lower, MANDIRI_HINTS)) return 'Bank Mandiri';
  return 'Bank Jago'; // default operasional harian
}

interface ParseOptions {
  /** Untuk uji: sumber waktu & ID yang deterministik. */
  now?: () => number;
  newId?: () => string;
}

export function parseNaturalLanguageExpenses(
  text: string,
  defaultDate: string = localDateString(),
  { now = Date.now, newId = () => crypto.randomUUID() }: ParseOptions = {},
): ParsedExpense[] {
  if (!text || !text.trim()) return [];

  // Pisah per baris, lalu per koma — kecuali koma pemisah ribuan (13,100).
  const lines = text.split(/\n+/).flatMap(line => {
    const parts = line.split(/,(?![0-9]{3})/);
    return parts.length > 1 ? parts : [line];
  });

  const parsed: ParsedExpense[] = [];

  for (const rawLine of lines) {
    // Buang prefix daftar ("1. ", "- ", "* ", "• ") tanpa merusak nominal.
    const trimmed = rawLine.trim().replace(/^[-*•]\s*|^(\d+[.)]\s+)/, '');
    if (!trimmed) continue;

    // 1. Waktu lebih dulu ("jam 14:30", "14:30", "jam 09.15", "jam 8 malam")
    //    agar 14:30 tidak terbaca sebagai nominal Rp14.
    let customItemHour: number | null = null;
    let customItemMinute = 0;
    const timeColonMatch = trimmed.match(/\b(?:jam\s*)?([01]?[0-9]|2[0-3]):([0-5][0-9])\b/i);
    const timeDotMatch = !timeColonMatch ? trimmed.match(/\bjam\s*([01]?[0-9]|2[0-3])\.([0-5][0-9])\b/i) : null;
    const simpleHourMatch = !timeColonMatch && !timeDotMatch ? trimmed.match(/\bjam\s*([1-9]|1[0-2])(?:\s*(pagi|siang|sore|malam))?\b/i) : null;

    let textForAmount = trimmed;
    if (timeColonMatch) {
      customItemHour = parseInt(timeColonMatch[1], 10);
      customItemMinute = parseInt(timeColonMatch[2], 10);
      textForAmount = textForAmount.replace(timeColonMatch[0], ' ');
    } else if (timeDotMatch) {
      customItemHour = parseInt(timeDotMatch[1], 10);
      customItemMinute = parseInt(timeDotMatch[2], 10);
      textForAmount = textForAmount.replace(timeDotMatch[0], ' ');
    } else if (simpleHourMatch) {
      let h = parseInt(simpleHourMatch[1], 10);
      const period = (simpleHourMatch[2] || '').toLowerCase();
      if ((period === 'sore' || period === 'malam') && h < 12) h += 12;
      if (period === 'siang' && h < 11) h += 12;
      customItemHour = h;
      customItemMinute = 0;
      textForAmount = textForAmount.replace(simpleHourMatch[0], ' ');
    }

    // 2. Nominal (5000000, 388.760, 44rb, 44k, 13,100, 15rb, 2jt)
    const match = textForAmount.match(/(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+)(?:\s*(rb|k|ribu|jt|juta))?/i);
    if (!match) continue;

    const unit = (match[2] || '').toLowerCase();
    const multiplier = unit === 'rb' || unit === 'k' || unit === 'ribu' ? 1000 : unit === 'jt' || unit === 'juta' ? 1000000 : 1;

    let amount = parseInt(match[1].replace(/[.,]/g, ''), 10);
    if (match[1].includes('.') || match[1].includes(',')) {
      const parts = match[1].split(/[.,]/);
      // Pemisah ribuan asli (13.100) → nilai apa adanya; selain itu kalikan satuan.
      amount = parts[parts.length - 1].length === 3 ? parseInt(parts.join(''), 10) : amount * multiplier;
    } else {
      amount = amount * multiplier;
    }
    if (isNaN(amount) || amount <= 0) continue;

    // 3. Rekening
    const account = detectAccount(trimmed);

    // 4. Deskripsi tanpa nominal, waktu, dan kata rekening
    let desc = textForAmount
      .replace(match[0], '')
      .replace(/\bjam\b/gi, '')
      .replace(/\b(di|via|pakai|by|bank)?\s*(mandiri|jago|tunai|cash)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!desc) desc = 'Pengeluaran';

    // 5. Kategori
    const category = detectCategory(desc);

    // 6. Waktu pencatatan
    let created_at: string;
    try {
      if (customItemHour !== null && !isNaN(customItemHour)) {
        const d = new Date(defaultDate + 'T00:00:00');
        d.setHours(customItemHour, customItemMinute || 0, parsed.length, 0);
        created_at = d.toISOString();
      } else {
        created_at = new Date(now() + parsed.length * 1000).toISOString();
      }
    } catch {
      created_at = new Date(now()).toISOString();
    }

    parsed.push({
      id: newId(),
      date: defaultDate,
      description: desc.charAt(0).toUpperCase() + desc.slice(1),
      amount,
      category,
      account,
      is_completed: true,
      created_at,
    });
  }

  return parsed;
}
