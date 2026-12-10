/**
 * What happens to one captured SMS: recorded, shown to the owner for review, or ignored. The table in
 * docs/variety-loop/DESIGN-SMS-REVIEW.md is the specification. Pure: no I/O.
 */
import { bankFromSender, isNonTransactionNotice, isPaymentNetwork } from '../../../supabase/functions/_shared/banks.ts';
import { classifySms } from '../../../supabase/functions/_shared/smsGuard.ts';
import { TransactionParser, withoutTrailingAd, type ParsedTransaction } from '../../../supabase/functions/_shared/smsParsing.ts';
import type { SmsModel } from '../smsModel/model.ts';
import type { PersonalPrediction } from '../smsModel/personal.ts';
import {
  describeSms,
  extractReference,
  isPhoneNumberSender,
  parseBankSms,
  prepareBody,
  readWording,
  type BankSmsIgnoreReason,
  type BankSmsResult,
} from './bankSms.ts';
import { detectCurrency, hasCurrency, movedAmount, moneyMentions } from '../../../supabase/functions/_shared/money.ts';

export type ReviewReason = 'new_sender' | 'disagreement' | 'foreign_currency' | 'unsure' | 'unreadable';

type Direction = 'In' | 'Out';

/** What the readers made of a message that needs the owner. Anything unsure is null. */
export interface SmsReading {
  /** In EGP. Null for any other currency: it must never be added up as pounds. */
  amount: number | null;
  /** Null when the message does not say which currency it means. */
  currency: string | null;
  /** The amount as written, when it is not (clearly) EGP. */
  originalAmount: number | null;
  direction: Direction | null;
  parsed: ParsedTransaction;
  reference: string | null;
  /** What the rules alone would have recorded, if anything. */
  rules: { amount: number; direction: string } | null;
}

export type Triage =
  | { kind: 'record'; result: Extract<BankSmsResult, { kind: 'transaction' }> }
  | { kind: 'review'; reason: ReviewReason; reading: SmsReading }
  | { kind: 'ignore'; reason: BankSmsIgnoreReason };

/** The direction the owner confirmed for this exact wording from this sender, if any. */
export type TrustedDirection = (sender: string, body: string, entity: string | null) => Direction | null;

/** As confident as the classifier must be before its disagreement counts. */
const CONFIDENT = 0.9;

/** General words of movement, used only to prefill a review item, never to record one. */
const HINT_IN = /\b(?:arrived|sent you|c[ao]me back|refund(?:ed)?|deposited|salary)\b|وصلك|وصلتك|وارد|لصالح|استرداد|رجعنا|إيداع|ايداع/i;
const HINT_OUT = /\b(?:spent|went out|transfer out|outgoing|taken out)\b|شراء|دفعت|اتخصم|سحبت|صادر|خرج|تم سداد/i;

const parser = new TransactionParser();

export function isKnownSender(sender: string): boolean {
  return bankFromSender(sender) !== null || isPaymentNetwork(sender);
}

const asDirection = (value: string | null | undefined): Direction | null => (value === 'In' || value === 'Out' ? value : null);

export function triageSms(sender: string, rawBody: string, model?: SmsModel, trusted?: TrustedDirection): Triage {
  const ignore = (reason: BankSmsIgnoreReason): Triage => ({ kind: 'ignore', reason });
  if (isPhoneNumberSender(sender)) return ignore('personal_sender');
  const full = prepareBody(rawBody);
  if (!full || !hasCurrency(full)) return ignore('not_financial');
  // Read a receipt without the advert that can follow it (the advert's prices are not the amount).
  const body = withoutTrailingAd(full);
  const verdict = classifySms(body);
  // The guard's declines never become money, and are not offered for review either.
  if (verdict === 'declined') return ignore('declined');
  if (isNonTransactionNotice(body)) return ignore('not_transaction');
  const wording = readWording(body);
  if (wording.otp && !wording.confirmed) return ignore('otp');

  const prediction = model?.predict(sender, rawBody.trim()) as (ReturnType<SmsModel['predict']> & Partial<PersonalPrediction>) | undefined;
  const sure = prediction && prediction.kind.confidence >= CONFIDENT ? prediction.kind.value : null;
  const sureNotMoney = sure !== null && sure !== 'transaction';
  const owner = prediction?.ownerDirection ?? null;
  const currency = detectCurrency(body);
  const moved = movedAmount(moneyMentions(body));

  const reading = (result: BankSmsResult | null): SmsReading => {
    const read = result?.kind === 'transaction' ? result : null;
    // A wrong prefilled direction is easy to confirm without noticing, so it is only offered when
    // nothing points the other way. The classifier alone is not believed about a new sender.
    const modelDirection = prediction && prediction.direction.confidence >= CONFIDENT ? prediction.direction.value : null;
    const saysIn = wording.in || HINT_IN.test(body);
    const saysOut = wording.out || HINT_OUT.test(body);
    const worded = saysIn === saysOut ? null : saysIn ? 'In' : 'Out';
    const byRules = asDirection(rules.kind === 'transaction' ? rules.parsed.direction : null) ?? worded;
    const direction: Direction | null =
      verdict === 'reversal' || verdict === 'refund'
        ? 'In'
        : (owner ??
          (byRules
            ? modelDirection && modelDirection !== byRules
              ? null
              : byRules
            : isKnownSender(sender)
              ? modelDirection
              : null));
    // A model-only reading is prefilled with the direction decided here, not its own.
    const parsed = rules.kind === 'transaction' ? rules.parsed : describeSms(sender, body, direction);
    let amount: number | null = null;
    if (currency === 'EGP') {
      // For an unfamiliar layout the rules can pick a card number or the balance.
      const written = read && moneyMentions(body).some((m) => !m.balance && m.value === read.amount);
      amount = read && (written || !moved) ? read.amount : (moved?.value ?? null);
    }
    return {
      amount,
      currency,
      originalAmount: currency === 'EGP' ? null : (moved?.value ?? null),
      direction,
      parsed: parsed.direction === (direction ?? 'None') ? parsed : { ...parsed, direction: direction ?? 'None' },
      reference: read?.reference ?? extractReference(body),
      rules: null,
    };
  };

  if (verdict === 'unreadable') {
    const blank = describeSms(sender, body, null);
    return {
      kind: 'review',
      reason: 'unreadable',
      reading: { amount: null, currency: null, originalAmount: null, direction: null, parsed: { ...blank, account: null }, reference: null, rules: null },
    };
  }

  const rules = parseBankSms(sender, rawBody);
  const both = model ? parseBankSms(sender, rawBody, model) : rules;
  const review = (reason: ReviewReason, result: BankSmsResult | null): Triage => ({
    kind: 'review',
    reason,
    reading: {
      ...reading(result),
      rules: rules.kind === 'transaction' ? { amount: rules.amount, direction: rules.parsed.direction } : null,
    },
  });

  if (rules.kind === 'transaction' && trusted?.(sender, rawBody, rules.parsed.entity) === rules.parsed.direction) {
    return { kind: 'record', result: rules };
  }
  if (rules.kind === 'ignored' && rules.reason === 'promotion' && sure !== 'transaction') return ignore('promotion');

  const readByRules = rules.kind === 'transaction' || (rules.kind === 'ignored' && rules.reason === 'foreign_currency');
  /** Nobody sees money: the rules read nothing and the classifier is confident there is none. */
  const neither = !readByRules && !wording.confirmed && sureNotMoney;
  const nothingMoved =
    !readByRules && !moved && !wording.confirmed && !wording.in && !wording.out && prediction?.kind.value !== 'transaction';
  if (neither) return ignore(sure === 'otp' || sure === 'promotion' || sure === 'declined' ? sure : 'not_transaction');
  if (nothingMoved) return ignore('no_amount');

  if (currency !== 'EGP') return review('foreign_currency', both);

  if (rules.kind === 'transaction') {
    if (!isKnownSender(sender)) return review('new_sender', rules);
    const guarded = verdict === 'reversal' || verdict === 'refund';
    const otherWay =
      !guarded && !owner && !!prediction && prediction.direction.confidence >= CONFIDENT && prediction.direction.value !== rules.parsed.direction;
    if (sureNotMoney || otherWay) return review('disagreement', rules);
    // The shared rules had no direction and the wording points both ways.
    if (!owner && wording.in && wording.out && parser.parse(body).type === 'Unknown') return review('unsure', rules);
    return { kind: 'record', result: rules };
  }
  if (both.kind === 'transaction') return review('unsure', both);
  return review(isKnownSender(sender) ? 'unsure' : 'new_sender', null);
}
