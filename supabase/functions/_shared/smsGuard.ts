// smsGuard.ts - Guardrails for declined, reversed, refunded, and unreadable bank SMS.
//
// Pure, dependency-free module (no imports): shared by the `process-sms` edge function (Deno),
// the on-device Android SMS parser, the read-time finance ledger, and the manual paste parser.

export type SmsVerdict = 'declined' | 'reversal' | 'refund' | 'unreadable' | 'ok';

const INVISIBLE_AND_DIACRITICS =
  /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u061C\uFEFF\u0640\u064B-\u065F\u0670]/g;

const DECLINED_PATTERNS: RegExp[] = [
  /\b(declined|rejected|unsuccessful)\b/,
  /\binvalid pin\b/,
  /\binsufficient (funds|balance)\b/,
  /\b(was|is|has been) not accepted\b/,
  /\bcould(n't| not) (complete|process) your\b/,
  /\bunable to be (completed|processed)\b/,
  /\b[\d,.]+ decline\b|\bdecline at\b/,
  /\b(was|is|has|could) not (be )?(been )?(completed|successful|processed|charged|approved)\b/,
  /\b(transaction|payment|transfer|purchase)\b[^.]{0,60}\bfailed\b/,
  /\bfailed (transaction|payment|transfer)\b/,
  /مرفوض/,
  /تم رفض/,
  /رفض (العمليه|عمليه|المعامله)/,
  /رفضت/,
  /تم الرفض/,
  /غير مقبول/,
  /لم تنجح/,
  /فشل تنفيذ/,
  /تعذر خصم/,
  /لا يمكن (اتمام|تنفيذ)/,
  /لعدم وجود رصيد/,
  /لم تتم/,
  /لم يتم (خصم|تنفيذ|اتمام|قبول|تحويل|الدفع|دفع)/,
  /تعذر (اتمام|تنفيذ)/,
  /ناسف لعدم/,
  /(العمليه|عمليه) (فاشله|غير ناجحه|غير مقبوله)/,
  /فشلت? (العمليه|عمليه|الدفع|التحويل)/,
  /رصيد(ك)? غير كاف/,
  /(لعدم|عدم) كفايه الرصيد/,
];

const REVERSAL_PATTERNS: RegExp[] = [
  /\b(has been|was|been) (reversed|cancell?ed|voided)\b/,
  /^reversal\b/,
  /\breversal (of|for)\b/,
  /\b(egp|usd|eur|sar|aed) ?[\d,.]+ reversal\b/,
  /\btransaction reversed\b/,
  /تم عكس/,
  /عكس (العمليه|عمليه|المعامله)/,
  /تم الغاء (عمليه|العمليه|المعامله|معامله)/,
];

const REFUND_PATTERNS: RegExp[] = [
  /\b(has been|was|been) refunded\b/,
  /\brefund of\b/,
  /تم (استرداد|رد|ارجاع) (مبلغ|المبلغ|قيمه)/,
];

const REVERSED_MARKERS = ['جنيه', 'مبلغ', 'بطاقه'] as const;

/** Arabic-Indic digits and their separators as ASCII, so every amount rule can read them. */
export function normalizeDigits(text: string): string {
  return (text || '')
    .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) & 0xf))
    .replace(/\u066B/g, '.')
    .replace(/\u066C/g, ',');
}

export function normalizeSms(text: string): string {
  return normalizeDigits(text)
    .normalize('NFKC')
    .replace(INVISIBLE_AND_DIACRITICS, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function unreverseWords(normalized: string): string {
  return normalized.replace(/[ء-ي]+/g, (word) => [...word].reverse().join(''));
}

function matchesAny(patterns: RegExp[], text: string): boolean {
  return patterns.some((re) => re.test(text));
}

/**
 * Banks end real receipts with "if this transaction was not made by you, call us". That condition
 * says nothing about this transaction, so it is dropped before looking for a decline or reversal.
 */
function dropConditions(normalized: string): string {
  return normalized
    .replace(/\b(if|unless|in case|should)\b[^.!;,:]*/g, ' ')
    .replace(/(^|[\s.،,!:؛(-])(?:اذا|لو|في حال(?:ه)?|ان لم)(?=\s)[^.!،,؛:]*/g, '$1 ');
}

/** Fee, policy and shop-name wording that holds a decline word without declining anything. */
function dropNonVerdicts(text: string): string {
  return text
    // A question ("Transactions declined abroad?") asks; it does not report.
    .replace(/[^.!?؟,،:]*[?؟]/g, ' ')
    .replace(/لم يتم خصم (اي )?(ال)?(رسوم|مصاريف|مصروفات|عمول\S*)/g, ' ')
    .replace(/(ال)?(عمليات|معاملات) (ال)?مرفوضه/g, ' ')
    .replace(/(تجنبا|لتجنب|غرامه|رسوم|مصاريف)[^.،]{0,30}?(عدم كفايه الرصيد|رصيد(ك)? غير كاف\S*)/g, ' ')
    .replace(/\b(declined|rejected|failed|unsuccessful) (transactions|payments)\b/g, ' ')
    .replace(/\binsufficient (funds|balance) (fee|charge|penalty)\b/g, ' ')
    .replace(/(\bat |@ ?)(declined|rejected|unsuccessful)\b/g, '$1merchant');
}

const SUCCESS = /تم خصم|تم اضافه|تم ايداع|\b(was charged|debited|credited)\b/;
const OTHER_ITEM = /\b(earlier|previous(ly)?|cheque|check)\b|سابق|شيك/;

/** A later sentence about an older item or a cheque does not undo a receipt that reports success. */
function dropOtherItems(text: string): string {
  const sentences = text.split(/(?<=[.!؟?])\s+/);
  if (!sentences.some((x) => SUCCESS.test(x) && !OTHER_ITEM.test(x))) return text;
  return sentences.filter((x) => !OTHER_ITEM.test(x)).join(' ');
}

const prepared = (normalized: string) => dropOtherItems(dropNonVerdicts(dropConditions(normalized)));

export function classifySms(text: string): SmsVerdict {
  const n = prepared(normalizeSms(text));
  if (matchesAny(DECLINED_PATTERNS, n)) return 'declined';

  const u = prepared(unreverseWords(normalizeSms(text)));
  if (matchesAny(DECLINED_PATTERNS, u)) return 'declined';

  if (matchesAny(REVERSAL_PATTERNS, n) || matchesAny(REVERSAL_PATTERNS, u)) return 'reversal';

  if (matchesAny(REFUND_PATTERNS, n) || matchesAny(REFUND_PATTERNS, u)) return 'refund';

  const r = [...n].reverse().join('');
  if (
    REVERSED_MARKERS.some((marker) => r.includes(marker)) &&
    !REVERSED_MARKERS.some((marker) => n.includes(marker))
  ) {
    return matchesAny(DECLINED_PATTERNS, r) ? 'declined' : 'unreadable';
  }

  return 'ok';
}
