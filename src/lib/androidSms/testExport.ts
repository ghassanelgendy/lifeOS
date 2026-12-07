/**
 * "Export test samples": real bank messages, masked on the phone, to measure readers against. Keeps
 * the layout and banking wording so a reader still has something to read. Allow-list only: any other
 * word, and anything where a name goes, becomes a made-up word; every number gets random digits of
 * the same shape. The same word or number is replaced the same way throughout one export. Pure.
 */
import { bankFromSender, isPaymentNetwork } from '../../../supabase/functions/_shared/banks.ts';
import { normalizeDigits } from '../../../supabase/functions/_shared/smsGuard.ts';
import { normalizeWord } from '../smsModel/features.ts';
import { GREETED_ROLES, GREETINGS, PARTY_CUES, PARTY_STOPS } from '../smsModel/redact.ts';
import { VOCABULARY } from '../smsModel/vocab.ts';
import { currencySpans } from '../../../supabase/functions/_shared/money.ts';

export const MAX_EXPORT = 100;

/** Further wording a reader needs. Same rule as vocab.ts: nothing that is also a person or a shop. */
const WORDING = `ending ends come left arrived spent paid pay sent came back returned added taken out collected settled posted remaining
spend ledger wallet avl bal dr cr pos atm chq dep fee fees recharge remittance incoming outgoing approved did not through
nothing went stopped enough funds undid money source trace just you your by into via using
اتخصم خصم دفعت بعت وصلك وصلتك سحبت فاضل الباقي المتبقي المتوفر دلوقتي رصيدك محفظتك محفظة كارتك آخره اخره اللي
صالح لصالح قيد مبلغ مبلغا قدرها بقيمة حوالة حوالتك صادرة واردة وارد صادر شراء عبر نقاط البيع لدى بطاقة الرسوم رسوم
انسحب سحب تم سداد فاتورة إيداع ايداع اتشحنت رجعنالك استرداد رد لك عكس اتلغى ورجعلك مكملتش مش كفاية مرفوضة فشلت
ماكينة فرع منفذ متجر الخدمة قسط مرتب شهر الشهري المنتهي`;

const KEPT = new Set([...VOCABULARY, ...WORDING.split(/\s+/)].filter((w) => w.length > 1).map(normalizeWord));
// "على" (on) normalises to the same letters as the name "علي".
KEPT.delete(normalizeWord('على'));
/** The owner's own things: after "from" or "to" they are not a name. */
const OWN = new Set(['wallet', 'كارتك', 'محفظتك'].map(normalizeWord));

export interface ExportSource {
  sender: string;
  body: string;
  /** What the owner said about it, if anything. */
  owner?: { kind: string; direction?: string };
}

export interface ExportLine {
  id: string;
  sender: string;
  body: string;
  tags: string[];
  party_alt: string[];
  owner: { kind: string; direction?: string } | null;
  /** Filled in by scripts/sms-bench/label.ts. */
  expected: Record<'kind' | 'direction' | 'amount' | 'currency' | 'party' | 'account_last4' | 'balance', null>;
}

/** A random integer below `n`. */
export type Random = (n: number) => number;
const secureRandom: Random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

const LATIN = 'abcdefghijklmnopqrstuvwxyz';
const ARABIC = 'بتثجحخدذرزسشصضطعغفقكلمنهوي';
const pair = (letters: string, i: number): string =>
  `${i >= letters.length ** 2 ? pair(letters, Math.floor(i / letters.length ** 2)) : ''}${letters[Math.floor(i / letters.length) % letters.length]}${letters[i % letters.length]}`;

const TOKEN = /LINK|[Aa]\/[Cc](?!\p{L})|\p{Nd}+(?:[.,\u066B\u066C]\p{Nd}+)*|\p{L}[\p{L}\p{M}]*|[\s\S]/gu;

export function createMasker(random: Random = secureRandom) {
  const words = new Map<string, string>();
  const numbers = new Map<string, string>();
  const used = new Set<string>();
  const senders = new Map<string, string>();

  function maskNumber(text: string): string {
    const key = normalizeDigits(text).replace(/,/g, '');
    const digits = key.replace(/\D/g, '');
    let fake = numbers.get(key);
    if (!fake) {
      const zeroFraction = /\.(0+)$/.exec(key)?.[1].length ?? 0;
      for (let attempt = 0; attempt < 20; attempt++) {
        fake = [...digits]
          .map((d, i) => {
            if (i >= digits.length - zeroFraction || (i === 0 && d === '0')) return '0';
            return String(i === 0 ? 1 + random(9) : random(10));
          })
          .join('');
        if (!used.has(fake)) break;
      }
      numbers.set(key, fake!);
      used.add(fake!);
    }
    let i = 0;
    return text.replace(/\p{Nd}/gu, (d) => {
      const n = Number(fake![i++]);
      const code = d.charCodeAt(0);
      // Same script as written: a reader must cope with Arabic-Indic digits.
      if (code >= 0x660 && code <= 0x669) return String.fromCharCode(0x660 + n);
      if (code >= 0x6f0 && code <= 0x6f9) return String.fromCharCode(0x6f0 + n);
      return String(n);
    });
  }

  function maskWord(word: string): string {
    const key = normalizeWord(word);
    let fake = words.get(key);
    if (!fake) {
      fake = /\p{Script=Arabic}/u.test(word) ? `ظ${pair(ARABIC, words.size)}` : `q${pair(LATIN, words.size)}`;
      words.set(key, fake);
    }
    if (word.length > 1 && word === word.toUpperCase()) return fake.toUpperCase();
    return word[0] !== word[0].toLowerCase() ? fake[0].toUpperCase() + fake.slice(1) : fake;
  }

  return {
    body(raw: string): string {
      const text = raw
        .normalize('NFKC')
        // eslint-disable-next-line no-misleading-character-class -- combining marks are removed on purpose
        .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u061C\uFEFF\u0640\u064B-\u065F\u0670]/g, '')
        .replace(/\S*(?:@\S+\.|https?:|www\.)\S*|\S+@\S+/gi, 'LINK');
      // Digit normalising keeps every character's place, so the positions match.
      const currencies = currencySpans(normalizeDigits(text));
      let out = '';
      let inName = false;
      let greeted = false;
      for (const m of text.matchAll(TOKEN)) {
        const token = m[0];
        const at = m.index;
        const currency = currencies.some(([start, end]) => at >= start && at < end);
        if (/^\p{Nd}/u.test(token)) {
          inName = false;
          out += maskNumber(token);
        } else if (currency) {
          inName = false;
          out += token;
        } else if (token === 'LINK' || /^a\/c$/i.test(token) || /^[xX]+$/.test(token)) {
          out += token;
        } else if (/^\p{L}/u.test(token)) {
          const norm = normalizeWord(token);
          if (greeted) {
            greeted = false;
            inName = !GREETED_ROLES.has(norm);
          }
          if (inName && !PARTY_STOPS.has(norm) && !PARTY_CUES.has(norm) && !OWN.has(norm)) {
            out += maskWord(token);
            continue;
          }
          inName = false;
          if (GREETINGS.has(norm)) greeted = true;
          if (PARTY_CUES.has(norm)) {
            inName = true;
            out += token;
          } else {
            out += KEPT.has(norm) || token === 'على' || GREETINGS.has(norm) ? token : maskWord(token);
          }
        } else if (/^[\s\p{P}\p{S}]/u.test(token)) {
          if (token === '(' || token === ',') inName = false;
          if (token === '@') inName = true;
          out += token;
        }
        // Anything else (other kinds of digits, control characters) is dropped.
      }
      return out;
    },
    /** A known bank by its canonical name; any other sender ID by a letter. */
    sender(sender: string): string {
      const bank = isPaymentNetwork(sender) ? 'InstaPay' : bankFromSender(sender);
      if (bank) return bank;
      const key = sender.trim().toLowerCase();
      let fake = senders.get(key);
      if (!fake) {
        const i = senders.size;
        fake = `SENDER${i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : ''}${String.fromCharCode(65 + (i % 26))}`;
        senders.set(key, fake);
      }
      return fake;
    },
  };
}

/** One JSON object per line, newest source first, repeats left out. */
export function buildTestExport(sources: ExportSource[], random?: Random): { text: string; count: number } {
  const mask = createMasker(random);
  const seen = new Set<string>();
  const lines: ExportLine[] = [];
  for (const source of sources) {
    const body = source.body.trim();
    if (!body || seen.has(body) || lines.length >= MAX_EXPORT) continue;
    seen.add(body);
    lines.push({
      id: `r${String(lines.length + 1).padStart(3, '0')}`,
      sender: mask.sender(source.sender),
      body: mask.body(body),
      tags: ['real'],
      party_alt: [],
      owner: source.owner ?? null,
      expected: { kind: null, direction: null, amount: null, currency: null, party: null, account_last4: null, balance: null },
    });
  }
  return { text: lines.map((l) => JSON.stringify(l)).join('\n'), count: lines.length };
}
