/**
 * On-device bank SMS parsing (Android APK). Builds on the shared rules in
 * supabase/functions/_shared/smsParsing.ts (the same ones the `process-sms` edge function runs)
 * and adds what the device knows and the edge function didn't: the SMS sender ID (bank / wallet),
 * stricter OTP and promotion filtering, and direction / merchant fallbacks for wording the shared
 * parser leaves as `Unknown` (CIB, Banque Misr, InstaPay, Vodafone Cash...).
 *
 * An optional on-device neural model (../smsModel) assists the rules. It can:
 *   - reject a message the rules would import, unless the wording confirms money moved;
 *   - import a transaction whose wording the rules don't recognise;
 *   - fill a direction, bank or counterparty the rules could not find.
 * It never overrides a field the rules did find, and never imports an OTP, promotion or decline.
 *
 * Pure: no I/O. The raw body never leaves this module except as the parsed fields.
 */
import {
  TransactionParser,
  isPromotionQuickFilter,
  type ParsedTransaction,
} from '../../../supabase/functions/_shared/smsParsing.ts';
import { bankFromSender, isPaymentDueNotice, isPaymentNetwork } from '../../../supabase/functions/_shared/banks.ts';
import { classifySms, normalizeDigits, type SmsVerdict } from '../../../supabase/functions/_shared/smsGuard.ts';
import { detectCurrency, hasCurrency, unsafeAmount } from '../../../supabase/functions/_shared/money.ts';
import type { SmsModel, SmsPrediction } from '../smsModel/model.ts';

/** Below this the model's opinion is not used. */
const MODEL_CONFIDENCE = 0.9;

export type BankSmsIgnoreReason = 'not_financial' | 'promotion' | 'otp' | 'not_transaction' | 'declined' | 'no_amount' | 'foreign_currency' | 'personal_sender';

export type BankSmsResult =
  | {
      kind: 'transaction';
      parsed: ParsedTransaction;
      amount: number;
      currency: string;
      /** Bank reference / transaction id, if the message has one. */
      reference: string | null;
    }
  | { kind: 'ignored'; reason: BankSmsIgnoreReason };

const parser = new TransactionParser();

/** Wording → institution name, for senders that don't say who they are. First match wins. */
const BODY_INSTITUTIONS: Array<[string, RegExp]> = [
  ['Vodafone Cash', /vodafone\s*cash|فودافون\s*كاش/i],
  ['Orange Cash', /orange\s*(?:cash|money)|اورنج\s*كاش|اورنچ\s*كاش/i],
  ['Etisalat Cash', /etisalat\s*cash|اتصالات\s*كاش/i],
  ['WE Pay', /we\s*pay|وي\s*باي/i],
  ['CIB', /\bCIB\b/],
  ['Banque Misr', /banque\s*misr|bank\s*misr|بنك\s*مصر/i],
  ['NBE', /\bNBE\b|البنك الأهلي|الاهلى/i],
  ['QNB', /\bQNB\b/i],
  ['HSBC', /\bHSBC\b/i],
];

/** Wording that confirms money actually moved (an OTP or promo never says this). */
const CONFIRMED_MOVEMENT =
  /\b(?:debited|credited|charged|withdrawn|was used|has been (?:sent|received|transferred|deducted)|you have (?:sent|received)|received money|successful(?:ly)? (?:money )?(?:transaction|transfer|payment|recharged?|cash ?out)|transfer (?:sent|received))\b|تم\s+(?:خصم|إضافة|اضافة|تنفيذ|استلام|إستلام|سحب|تحويل|دفع|سداد|شراء|إيداع|ايداع)|استقبلت/i;

const OTP_WORDING =
  /\botp\b|one[\s-]?time (?:password|pin|code)|verification code|activation code|passcode|\b(?:login|security) (?:pin|code)\b|لمرة واحدة|رمز التحقق|كود التحقق|كود التفعيل|رمز التفعيل|الرمز السري|الكود السري|كلمة السر المؤقتة|هذا الكود سر/i;

const PROMO_WORDING =
  /\d+\s*%|\boffers?\b|\bpromo|\bwin\b|\benjoy\b|T&Cs?\b|terms and conditions|عرض|اكسب|تكسب|استمتع|جوائز|جوايز|الشروط والأحكام|احصل على/i;

const IN_WORDING =
  /\bcredited\b|\breceived\b|\bdeposit(?:ed)?\b|\brefund(?:ed)?\b|تم\s+(?:إضافة|اضافة|استلام|إستلام|إيداع|ايداع)|استقبلت/i;
const OUT_WORDING =
  /\bcharged\b|\bdebited\b|\bpurchase\b|\bwas used\b|\bwithdrawn\b|\bwithdrawal\b|\bsent\b|\bpaid\b|\bpayment\b|\bsuccessful (?:money )?transfer\b|\brecharged?\b|تم\s+(?:خصم|سحب|تحويل|دفع|سداد|شراء)/i;

function firstIndex(re: RegExp, text: string): number {
  const m = re.exec(text);
  return m ? m.index : -1;
}

export function detectInstitution(sender: string, body: string): string | null {
  return bankFromSender(sender) ?? BODY_INSTITUTIONS.find(([, re]) => re.test(body))?.[0] ?? null;
}

export { detectCurrency };

/** The text every reader sees: ASCII digits, and spellings of the pound the shared rules know. */
export function prepareBody(raw: string): string {
  return normalizeDigits(raw || '')
    .replace(/(?<![ء-ي])ج\s?\.\s?م(?![ء-ي])\.?/g, 'جنيه')
    .replace(/E£/g, 'EGP')
    .trim();
}

/** What the wording alone says, for deciding whether a person should look. */
export function readWording(body: string): { confirmed: boolean; otp: boolean; in: boolean; out: boolean } {
  return {
    confirmed: CONFIRMED_MOVEMENT.test(body),
    otp: OTP_WORDING.test(body),
    in: IN_WORDING.test(body),
    out: OUT_WORDING.test(body),
  };
}

/** A best guess at the fields of a message no reader recognised. */
export function describeSms(sender: string, body: string, direction: 'In' | 'Out' | null): ParsedTransaction {
  const parsed = parser.parse(body, sender);
  const institution = detectInstitution(sender, body) ?? parsed.bank;
  const type = direction ? fallbackType(body, direction) : 'Unknown';
  return {
    ...parsed,
    bank: isPaymentNetwork(institution) ? 'Unknown' : institution,
    direction: direction ?? 'None',
    type,
    entity: direction ? fallbackEntity(body, direction) : null,
    cashFlow: direction ? parser.determineCashFlow(direction, type) : 'Unknown',
    skipInsert: false,
  };
}

export function extractReference(body: string): string | null {
  const m =
    /(?:ref(?:erence)?(?:\s*(?:no\.?|number|#))?|transaction id|trx id)\s*[:#.]?\s*([A-Za-z0-9-]{4,})/i.exec(body) ??
    /(?:رقم مرجعي|الرقم المرجعي|رقم العملية)\s*[:#]?\s*([A-Za-z0-9-]{4,})/.exec(body);
  return m ? m[1] : null;
}

/** Merchant / counterparty for wording the shared parser doesn't cover. */
function fallbackEntity(body: string, direction: string): string | null {
  const stop = String.raw`(?=\s+(?:on|at|from|with|via|using|يوم|بتاريخ|الساعة|الساعه|على|رقم|بنجاح|رصيد|رصيدك)\b|\s+(?:يوم|بتاريخ|الساعة|الساعه|على|رقم|بنجاح|رصيد|رصيدك)(?=[\s.,،]|$)|\s*[.,،]\s|\s*[.,،]?$)`;
  const patterns =
    direction === 'In'
      ? [new RegExp(String.raw`\bfrom\s+(?!your\b)(.+?)` + stop, 'i'), new RegExp(String.raw`من\s+(?:رقم\s+)?(?!حساب|بطاق)(.+?)` + stop)]
      : [
          new RegExp(String.raw`\b(?:at|@)\s+(.+?)` + stop, 'i'),
          new RegExp(String.raw`(?:لدى|عند)\s+(.+?)` + stop),
          new RegExp(String.raw`\bto\s+(?!your\b)(.+?)` + stop, 'i'),
          new RegExp(String.raw`(?:إلى|الى)\s+(?:رقم\s+)?(.+?)` + stop),
        ];
  for (const re of patterns) {
    const m = re.exec(body);
    const v = m?.[1]?.trim();
    // "at 10:15" / "on 12/11" are timestamps, not a merchant.
    if (v && v.length <= 60 && !/^\d{1,2}[/:-]\d{1,2}/.test(v)) return v;
  }
  return null;
}

export function fallbackType(body: string, direction: 'In' | 'Out'): string {
  if (direction === 'In') return /transfer|تحويل|insta\s*pay|انستا/i.test(body) ? 'Transfer In' : 'Credit';
  if (/\batm\b|سحب/i.test(body)) return 'ATM Withdrawal';
  if (/\bsent\b|transfer|تحويل/i.test(body)) return 'Transfer Out';
  if (/card|بطاقة|charged|purchase|شراء|was used/i.test(body)) return 'Card Purchase';
  return 'Debit';
}

export function isPhoneNumberSender(sender: string): boolean {
  return /^\+?\d{8,}$/.test(normalizeDigits(sender).replace(/[\s()-]/g, ''));
}

/**
 * Classifies one SMS. Returns the parsed transaction, or why it was ignored (OTP, promotion,
 * declined, not a bank message...). Ignored messages must never create a transaction.
 */
export function parseBankSms(sender: string, rawBody: string, model?: SmsModel): BankSmsResult {
  const body = prepareBody(rawBody);
  // Banks and wallets send from alphanumeric IDs or short codes. A message from a phone number is
  // a person (or a spoofing attempt) and must never create a transaction.
  if (isPhoneNumberSender(sender)) return { kind: 'ignored', reason: 'personal_sender' };
  if (!body || !hasCurrency(body)) return { kind: 'ignored', reason: 'not_financial' };
  const verdict = classifySms(body);
  if (verdict === 'declined') return { kind: 'ignored', reason: 'declined' };
  if (verdict === 'unreadable') return { kind: 'ignored', reason: 'not_transaction' };
  if (isPaymentDueNotice(body)) return { kind: 'ignored', reason: 'not_transaction' };

  // The model reads the message as it arrived, which is also how it learned the owner's corrections.
  const prediction = model?.predict(sender, rawBody.trim());
  const result = parseWithRules(sender, body, prediction);
  if (!prediction || prediction.kind.confidence < MODEL_CONFIDENCE) return result;

  const kind = prediction.kind.value;
  if (result.kind === 'transaction') {
    if (kind === 'transaction' || CONFIRMED_MOVEMENT.test(body)) return result;
    const reasons = { declined: 'declined', otp: 'otp', promotion: 'promotion', notice: 'not_transaction', other: 'not_financial' } as const;
    return { kind: 'ignored', reason: reasons[kind] };
  }
  if (kind === 'transaction' && (result.reason === 'not_transaction' || result.reason === 'no_amount')) {
    return fromModel(sender, body, prediction, verdict) ?? result;
  }
  return result;
}

function confident<T>(scored: { value: T; confidence: number } | null | undefined): T | null {
  return scored && scored.confidence >= MODEL_CONFIDENCE ? scored.value : null;
}

/** A transaction built from the model alone, for wording the rules don't recognise. */
function fromModel(sender: string, body: string, prediction: SmsPrediction, verdict: SmsVerdict): BankSmsResult | null {
  const amount = confident(prediction.amount);
  const modelDirection = confident(prediction.direction);
  const direction: 'In' | 'Out' | null =
    verdict === 'reversal' || verdict === 'refund' ? 'In' : modelDirection;
  if (amount == null || amount <= 0 || !direction || detectCurrency(body) !== 'EGP') return null;
  if (OTP_WORDING.test(body) || PROMO_WORDING.test(body) || isPromotionQuickFilter(body)) return null;

  const parsed = parser.parse(body);
  const bank = detectInstitution(sender, body) ?? confident(prediction.bank);
  // An unrecognised sender with no recognisable bank is not enough to record money.
  if (!bank || bank === 'unknown') return null;
  const heldAt = isPaymentNetwork(bank) ? 'Unknown' : bank;
  const type =
    verdict === 'reversal'
      ? 'Reversal'
      : verdict === 'refund'
        ? 'Refund'
        : fallbackType(body, direction);
  return {
    kind: 'transaction',
    amount: Math.round(amount * 100) / 100,
    currency: 'EGP',
    reference: extractReference(body),
    parsed: {
      ...parsed,
      bank: heldAt,
      direction,
      type,
      amount: String(amount),
      entity: confident(prediction.party),
      account: parsed.account ?? confident(prediction.account),
      cashFlow: parser.determineCashFlow(direction, type),
      skipInsert: false,
    },
  };
}

function parseWithRules(sender: string, body: string, prediction?: SmsPrediction): BankSmsResult {
  const confirmed = CONFIRMED_MOVEMENT.test(body);
  if (OTP_WORDING.test(body) && !confirmed) return { kind: 'ignored', reason: 'otp' };
  // Receipts often end with an advert, so wording that confirms movement wins.
  if (isPromotionQuickFilter(body) && !confirmed) return { kind: 'ignored', reason: 'promotion' };
  if (PROMO_WORDING.test(body) && !confirmed) return { kind: 'ignored', reason: 'promotion' };

  const parsed = parser.parse(body);
  if (parsed.skipInsert) return { kind: 'ignored', reason: 'not_transaction' };
  if (parsed.type === 'Declined' || parsed.direction === 'None') return { kind: 'ignored', reason: 'declined' };

  const amount = parsed.amount == null ? NaN : Number(parsed.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { kind: 'ignored', reason: 'no_amount' };

  const refined: ParsedTransaction = { ...parsed };

  // Bank: the sender ID is the most reliable signal. The shared parser falls back to "QNB".
  const institution = detectInstitution(sender, body);
  const modelBank = confident(prediction?.bank);
  if (institution) refined.bank = institution;
  // The shared parser's "QNB" is a fallback guess; prefer the model when nothing names a bank.
  else if (modelBank && modelBank !== 'unknown') refined.bank = modelBank;
  // InstaPay carries the money; the account it names belongs to a bank the app works out later.
  if (isPaymentNetwork(refined.bank)) refined.bank = 'Unknown';

  if (refined.type === 'Unknown') {
    const inAt = firstIndex(IN_WORDING, body);
    const outAt = firstIndex(OUT_WORDING, body);
    const guess = confident(prediction?.direction);
    if (inAt < 0 && outAt < 0) return { kind: 'ignored', reason: 'not_transaction' };
    const direction: 'In' | 'Out' =
      inAt >= 0 && outAt >= 0 && guess ? guess : inAt >= 0 && (outAt < 0 || inAt < outAt) ? 'In' : 'Out';
    refined.direction = direction;
    refined.type = fallbackType(body, direction);
    refined.cashFlow = parser.determineCashFlow(direction, refined.type);
  }

  if (refined.entity) {
    // The shared HSBC rule can capture the whole "From HSBC: ... from NAME" prefix.
    refined.entity = refined.entity.replace(/^.*\bfrom\s+/i, '').trim() || null;
  }
  if (!refined.entity) refined.entity = fallbackEntity(body, refined.direction) ?? confident(prediction?.party);

  if (!refined.account) {
    const ending = /(?:ending(?:\s+with|\s+in)?|المنتهي(?:ة)?\s*ب)\s*[*x]*\s*(\d{4})\b/i.exec(body);
    if (ending) refined.account = `****${ending[1]}`;
  }
  // Wallet messages: a phone number that is the counterparty is not the user's account.
  if (refined.account && refined.account === refined.entity) refined.account = null;

  // Only EGP is stored (transactions have no currency column). For other currencies the shared
  // amount rules can pick up the wrong number, so it is left to the owner (see triage.ts). A
  // currency that cannot be told apart is not assumed to be EGP.
  const currency = detectCurrency(body);
  if (currency !== 'EGP') return { kind: 'ignored', reason: 'foreign_currency' };
  if (unsafeAmount(body, amount)) return { kind: 'ignored', reason: 'no_amount' };

  return {
    kind: 'transaction',
    parsed: refined,
    amount: Math.round(amount * 100) / 100,
    currency,
    reference: extractReference(body),
  };
}
