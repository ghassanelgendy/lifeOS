/**
 * Currencies and the amounts written next to them, for banks the rules have never seen. Pure, no
 * imports: shared by the on-device Android parser and the `process-sms` edge function.
 * Expects text whose digits are already ASCII (`normalizeDigits`).
 * The candidate filter in SmsQueue.java must let through everything found here.
 */

/** ISO code, or null when the message does not say which riyal, dinar... it means. */
export type Currency = string | null;

export interface MoneyMention {
  value: number;
  currency: Currency;
  /** The remaining balance or limit, not what moved. */
  balance: boolean;
  fee: boolean;
}

interface CurrencyToken {
  currency: Currency;
  start: number;
  end: number;
  /** Written in Latin letters or a symbol: usually before the number. */
  latin: boolean;
  /** Counts only when a number stands next to it (a code that is also an English word). */
  needsNumber: boolean;
}

/** Not part of a longer Arabic word, apart from an article or "and" / "by" in front. */
const arabicWord = (word: string) => String.raw`(?<![ء-ي])(?:و|ب)?(?:ال)?(?:${word})(?:ا|ات|ين)?(?![ء-ي])`;
/** Dotted abbreviations such as ر.س */
const dotted = (a: string, b: string) => String.raw`(?<![ء-ي])${a}\s?\.\s?${b}(?![ء-ي])\.?`;
const code = (codes: string) => String.raw`(?<![A-Za-z])(?:${codes})(?![A-Za-z])`;

const NAMED: Array<[word: string, adjective: string, currency: string]> = [
  ['ريال', 'سعودي', 'SAR'], ['ريال', 'قطري', 'QAR'], ['ريال', '(?:عماني|عُماني)', 'OMR'], ['ريال', 'يمني', 'YER'],
  ['درهم', '(?:[إا]ماراتي)', 'AED'], ['درهم', 'مغربي', 'MAD'],
  ['دينار', 'كويتي', 'KWD'], ['دينار', 'بحريني', 'BHD'], ['دينار', '(?:[أا]ردني)', 'JOD'], ['دينار', 'عراقي', 'IQD'],
  ['دينار', 'ليبي', 'LYD'], ['دينار', 'تونسي', 'TND'], ['دينار', 'جزائري', 'DZD'],
  ['جنيه', '(?:[إا]سترليني)', 'GBP'], ['جنيه', 'سوداني', 'SDG'],
];

const ABBREVIATED: Array<[a: string, b: string, currency: Currency]> = [
  ['ج', 'م', 'EGP'], ['ج', 'س', 'SDG'], ['ر', 'س', 'SAR'], ['ر', 'ق', 'QAR'], ['ر', 'ع', 'OMR'], ['ر', 'ي', 'YER'],
  ['د', 'إ', 'AED'], ['د', 'ك', 'KWD'], ['د', 'ب', 'BHD'], ['د', 'أ', 'JOD'], ['د', 'ا', null], ['د', 'ع', 'IQD'],
  ['د', 'ل', 'LYD'], ['د', 'ت', 'TND'], ['د', 'ج', 'DZD'], ['د', 'م', 'MAD'], ['ل', 'ل', 'LBP'], ['ل', 'س', 'SYP'],
];

/** Codes recognised wherever they appear. */
const COMMON_CODES = 'USD|EUR|GBP|SAR|AED|QAR|KWD|BHD|OMR|JOD';
/** Codes that need a number beside them ("TRY" and "MAD" are also words). */
const OTHER_CODES =
  'IQD|LYD|TND|DZD|MAD|SDG|YER|LBP|SYP|TRY|INR|PKR|CHF|CAD|AUD|NZD|JPY|CNY|HKD|SGD|SEK|NOK|DKK|ZAR|NGN|KES|RUB|BRL|MXN|MYR|IDR|THB|PHP|KRW|PLN|CZK|HUF|RON|ILS|BDT|LKR|NPR|GHS|UGX|TZS|ETB';

interface Pattern {
  source: string;
  flags?: string;
  currency: Currency | ((match: string) => Currency);
  latin?: boolean;
  needsNumber?: boolean;
}

/** Earlier patterns win where two overlap, so the specific ones come first. */
const PATTERNS: Pattern[] = [
  ...NAMED.map(([word, adjective, currency]) => ({ source: `${arabicWord(word)}\\s+(?:ال)?${adjective}`, currency })),
  ...ABBREVIATED.map(([a, b, currency]) => ({ source: dotted(a, b), currency })),
  { source: 'جنيها?|جنية|جنيهات|جم(?=[\\s.,،]|$)', currency: 'EGP' },
  { source: arabicWord('ريال'), currency: null },
  { source: arabicWord('دينار|دنانير'), currency: null },
  { source: arabicWord('درهم|دراهم'), currency: 'AED' },
  { source: arabicWord('دولار'), currency: 'USD' },
  { source: arabicWord('يورو'), currency: 'EUR' },
  { source: '﷼', currency: null },
  { source: code('EGP'), flags: 'i', currency: 'EGP', latin: true },
  { source: 'E£', currency: 'EGP', latin: true },
  { source: '\\bL\\.?E\\b', flags: 'i', currency: 'EGP', latin: true },
  { source: code(COMMON_CODES), currency: (m) => m, latin: true },
  { source: code(OTHER_CODES), currency: (m) => m, latin: true, needsNumber: true },
  // The same codes in small letters, and the short forms Gulf and Asian banks write.
  { source: code(COMMON_CODES), flags: 'i', currency: (m) => m.toUpperCase(), latin: true, needsNumber: true },
  { source: code('KD'), currency: 'KWD', latin: true, needsNumber: true },
  { source: code('QR'), currency: 'QAR', latin: true, needsNumber: true },
  { source: code('BD'), currency: 'BHD', latin: true, needsNumber: true },
  { source: code('RO'), currency: 'OMR', latin: true, needsNumber: true },
  { source: code('Rs'), currency: null, latin: true, needsNumber: true },
  { source: code('SR|Dhs?|DHS'), currency: (m) => (m === 'SR' ? 'SAR' : 'AED'), latin: true, needsNumber: true },
  { source: code('(?:US\\s+)?dollars?'), flags: 'i', currency: 'USD', latin: true, needsNumber: true },
  { source: code('euros?'), flags: 'i', currency: 'EUR', latin: true, needsNumber: true },
  { source: code('dirhams?'), flags: 'i', currency: 'AED', latin: true, needsNumber: true },
  { source: code('riyals?|dinars?'), flags: 'i', currency: null, latin: true, needsNumber: true },
  { source: 'US\\$|\\$', currency: 'USD', latin: true },
  { source: '€', currency: 'EUR', latin: true },
  { source: '£', currency: 'GBP', latin: true },
  { source: '₺', currency: 'TRY', latin: true },
  { source: '₹', currency: 'INR', latin: true },
];

const NUMBER = /\d+(?:,\d{3})*(?:\.\d+)?/g;
/** What may stand between a currency and its number. */
const GAP = /^[\s:*]{0,3}$/;

interface NumberAt {
  text: string;
  start: number;
  end: number;
}

/** Numbers that can be amounts: not part of a date, a time or a masked card. */
function amounts(body: string): NumberAt[] {
  return [...body.matchAll(NUMBER)]
    .map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }))
    .filter(
      (n) =>
        !/(?:\d[/:-]|[*xX#]{2}|\*)$/.test(body.slice(Math.max(0, n.start - 2), n.start)) &&
        !/^[/:-]\d/.test(body.slice(n.end, n.end + 2)),
    );
}

function numberBeside(body: string, token: CurrencyToken, numbers: NumberAt[], used: Set<NumberAt>): NumberAt | null {
  const before = numbers.find((n) => !used.has(n) && n.end <= token.start && GAP.test(body.slice(n.end, token.start)));
  const after = numbers.find((n) => !used.has(n) && n.start >= token.end && GAP.test(body.slice(token.end, n.start)));
  if (before && after) {
    const decimal = [before, after].filter((n) => n.text.includes('.'));
    if (decimal.length === 1) return decimal[0];
    return token.latin ? after : before;
  }
  return before ?? after ?? null;
}

function tokens(body: string): CurrencyToken[] {
  const found: CurrencyToken[] = [];
  for (const p of PATTERNS) {
    for (const m of body.matchAll(new RegExp(p.source, `g${p.flags ?? ''}`))) {
      const start = m.index;
      const end = start + m[0].length;
      if (found.some((t) => start < t.end && end > t.start)) continue;
      const currency = typeof p.currency === 'function' ? p.currency(m[0]) : p.currency;
      found.push({ currency, start, end, latin: !!p.latin, needsNumber: !!p.needsNumber });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

const BALANCE_BEFORE =
  /(?:balance|\bbal\b|\bavl\b|\bavail(?:able)?\b|\bremaining\b|\bleft:|\blimit\b|رصيد\S*|الرصيد|المتاح|المتوفر|المتبقي|المتبقى|فاضل|الباقي)[^\d.|\n!؟?]{0,24}$/i;
const FEE_BEFORE = /(?:\bfees?\b|\bcharges?:|رسوم|الرسوم|مصاريف|عمولة|العمولة)[^\d.|\n]{0,15}$/i;

function scan(body: string) {
  const numbers = amounts(body);
  const used = new Set<NumberAt>();
  const found: Array<CurrencyToken & { number: NumberAt | null }> = [];
  for (const token of tokens(body)) {
    const number = numberBeside(body, token, numbers, used);
    if (number) used.add(number);
    else if (token.needsNumber) continue;
    found.push({ ...token, number });
  }
  return found;
}

export function moneyMentions(body: string): MoneyMention[] {
  return scan(body).flatMap((t) => {
    if (!t.number) return [];
    const value = Number(t.number.text.replace(/,/g, ''));
    const before = body.slice(0, Math.min(t.start, t.number.start));
    return value > 0 ? [{ value, currency: t.currency, balance: BALANCE_BEFORE.test(before), fee: FEE_BEFORE.test(before) }] : [];
  });
}

/** The amount most likely to be what moved: never the balance, a fee only if nothing else is left. */
export function movedAmount(mentions: MoneyMention[]): MoneyMention | null {
  return mentions.find((m) => !m.balance && !m.fee) ?? mentions.find((m) => !m.balance) ?? null;
}

export function hasCurrency(body: string): boolean {
  return scan(body).length > 0;
}

/** Where currency tokens stand, so masking can keep them. */
export function currencySpans(body: string): Array<[number, number]> {
  return tokens(body).map((t) => [t.start, t.end]);
}

/**
 * 'EGP' only when every currency named is the Egyptian pound. Otherwise the foreign one (of the
 * amount that moved, if possible), or null when it cannot be told.
 */
export function detectCurrency(body: string): Currency {
  const all = scan(body);
  const foreign = all.filter((t) => t.currency !== 'EGP');
  if (foreign.length === 0) return all.length > 0 ? 'EGP' : null;
  const moved = movedAmount(moneyMentions(body));
  return moved && moved.currency !== 'EGP' ? moved.currency : foreign[0].currency;
}

/** A number introduced as a card or account, not as money. */
const CARD_BEFORE = /(?:\b(?:card|account|acc\.?|ending(?:\s+(?:with|in))?)|المنتهي(?:ة)?\s*ب|بطاقة(?:\s+رقم)?|حساب(?:كم)?(?:\s+رقم)?)\s*[*xX#]*\s*$/i;
/** A three-letter code in front of the number that is no currency listed above. */
const UNLISTED_CODE_BEFORE = /(?<![A-Za-z])(?!EGP|ATM|IPN|REF|FOR|THE|PIN|POS)[A-Z]{3}\s*$/;

/**
 * Why `amount`, as the rules read it, must not be saved as pounds; null when nothing speaks against
 * it. `body` must have ASCII digits. The rules fall back to any number, so a card number or a date
 * can arrive here.
 */
export function unsafeAmount(body: string, amount: number): 'foreign_currency' | 'not_amount' | null {
  if (moneyMentions(body).some((m) => m.currency === 'EGP' && !m.balance && !m.fee && m.value === amount)) return null;
  if (scan(body).some((t) => t.currency !== 'EGP')) return 'foreign_currency';
  const written = amounts(body).filter(
    (n) => Number(n.text.replace(/,/g, '')) === amount && !CARD_BEFORE.test(body.slice(0, n.start)),
  );
  if (written.length === 0) return 'not_amount';
  return written.every((n) => UNLISTED_CODE_BEFORE.test(body.slice(0, n.start))) ? 'foreign_currency' : null;
}
