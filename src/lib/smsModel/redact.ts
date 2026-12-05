/**
 * Turns one bank SMS into a template that can be shared for training. Allow-list only: a word
 * survives when it is in vocab.ts; numbers become typed placeholders; names and merchants are masked
 * by position first. The result is redacted, not anonymous: it is uploaded under the user's account.
 */
import { bankFromSender, isPaymentNetwork } from '../../../supabase/functions/_shared/banks.ts';
import { normalizeWord } from './features.ts';
import { VOCABULARY } from './vocab.ts';

export interface SharedTemplate {
  template: string;
  /** Canonical bank name, or empty. Never the raw sender. */
  sender: string;
}

const words = new Set(VOCABULARY.map(normalizeWord));
// "على" (on) normalises to the same letters as the name "علي".
words.delete(normalizeWord('على'));

const set = (list: string) => new Set(list.split(' ').map(normalizeWord));
/** What follows these is who or where. */
export const PARTY_CUES = set('from to at @ من الى إلى لدى عند');
export const GREETINGS = set('dear عزيزي عزيزتي');
/** Greeted words that are not a person's name. */
export const GREETED_ROLES = set('customer client valued العميل عميلنا');
/** These end (or prevent) a masked name. */
export const PARTY_STOPS = set(
  'on with for your the our a an has was is date balance ref reference card account acc amount egp ' +
    'تم يوم بتاريخ الساعة رقم رصيد رصيدك رصيدكم بطاقة بطاقتك بطاقتكم حساب حسابك حسابكم لحسابك مبلغ بمبلغ جنيه جنية جم',
);
const CURRENCY = set('egp usd eur sar aed le جنيه جنية جم');
const BALANCE = set('balance bal رصيد الرصيد رصيدك رصيدكم المتاح');
const ACCOUNT = set('card account acc ending بطاقة البطاقة بطاقتك حساب الحساب حسابك حسابكم لحسابك لحسابكم رقم كارت');
const REFERENCE = set('ref reference المرجعي مرجعي');

const TOKEN = /\{(?:NUM|URL)\}|[A-Za-z]+|[\u0621-\u065F\u0670-\u06D3]+|\*+|[^\s]/g;
const PUNCTUATION = new Set(['.', ',', ':', '-', '(', ')']);
const MAX_LENGTH = 600;

function prepare(body: string): string {
  return body
    .normalize('NFKC')
    // eslint-disable-next-line no-misleading-character-class -- combining marks are removed on purpose
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u061C\uFEFF\u0640\u064B-\u065F\u0670]/g, '')
    .replace(/\S*(?:@\S+\.|https?:|www\.)\S*|\S+@\S+/gi, ' {URL} ')
    .replace(/\p{Nd}/gu, '0')
    .replace(/0+(?:[.,\u066B\u066C/:-]0+)*/g, ' {NUM} ');
}

export function redactSms(sender: string, body: string): SharedTemplate | null {
  const raw = prepare(body).match(TOKEN) ?? [];
  const norm = raw.map(normalizeWord);
  const isWord = (i: number) => /^[A-Za-z\u0621-\u06D3]/.test(raw[i] ?? '');
  const near = (i: number, wanted: Set<string>, back: number) =>
    norm.slice(Math.max(0, i - back), i).some((w) => wanted.has(w));

  const out: string[] = [];
  let known = 0;
  let inParty = false;
  const push = (item: string) => {
    if ((item === '§' || item === '{PARTY}') && out[out.length - 1] === item) return;
    out.push(item);
  };

  for (let i = 0; i < raw.length; i++) {
    if (inParty) {
      // Names may hold dots, ampersands and apostrophes; only a stop word or a number ends them.
      if (raw[i] !== '{NUM}' && !PARTY_STOPS.has(norm[i]) && !PARTY_CUES.has(norm[i]) && !/^[,:(]$/.test(raw[i])) {
        push('{PARTY}');
        continue;
      }
      inParty = false;
    }
    if (raw[i] === '{NUM}') {
      if (near(i, BALANCE, 3)) push('{BAL}');
      else if (near(i, REFERENCE, 3)) push('{REF}');
      else if (CURRENCY.has(norm[i - 1] ?? '') || CURRENCY.has(norm[i + 1] ?? '')) push('{AMT}');
      else if (near(i, ACCOUNT, 3)) push('{ACC}');
      else push('{NUM}');
    } else if (raw[i] === '{URL}') {
      push('§');
    } else if (PUNCTUATION.has(raw[i])) {
      out.push(raw[i]);
    } else if (GREETINGS.has(norm[i])) {
      if (words.has(norm[i])) known++;
      push(words.has(norm[i]) ? raw[i].toLowerCase() : '§');
      inParty = !GREETED_ROLES.has(norm[i + 1] ?? '');
    } else if (PARTY_CUES.has(norm[i])) {
      if (raw[i] !== '@') known++;
      out.push(raw[i] === '@' ? 'at' : raw[i].toLowerCase());
      inParty = true;
    } else if (words.has(norm[i]) || raw[i] === 'على') {
      known++;
      push(raw[i].toLowerCase());
    } else if (isWord(i)) {
      push('§');
    }
  }

  const template = out.join(' ');
  if (known < 3 || template.length > MAX_LENGTH) return null;
  const bank = isPaymentNetwork(sender) ? 'InstaPay' : bankFromSender(sender);
  return { template, sender: bank ?? '' };
}
