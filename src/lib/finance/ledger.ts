/**
 * What stored transactions mean, worked out on read so older rows are covered too:
 *  - which bank holds the money (InstaPay is not a bank),
 *  - which accounts a user has at each bank, with cards folded into the account they draw on,
 *  - which rows are transfers between the user's own accounts (not income, not spending).
 * Pure: no I/O, and nothing here is written back to the database.
 */
import { bankFromSender, isPaymentNetwork } from '../../../supabase/functions/_shared/banks.ts';
import { classifySms, normalizeSms } from '../../../supabase/functions/_shared/smsGuard.ts';
import { normalizeBankName } from '../bankDetection';
import type { Transaction } from '../../types/schema';
import { computeFee, type FeeRule } from './fees';
import { normalizeAccountLabel } from './accountFormat';

export type TransferOverride = 'transfer' | 'normal';

export interface LedgerOptions {
  /** `bank|digits` → target digits, chosen by the user. */
  links?: Record<string, string>;
  overrides?: Record<string, TransferOverride>;
  /** The user's name(s), e.g. from their profile. */
  ownerNames?: string[];
  /** The user's transaction fee rules; each outgoing row gets its `fee` from them. */
  feeRules?: FeeRule[];
}

export interface BankAccount {
  key: string;
  bank: string;
  /** Digits that identify the account itself. */
  id: string;
  /** Other card / account numbers that are the same money. */
  linked: string[];
  isCard: boolean;
}

const MINUTE = 60_000;
/** Same amount leaving one account and arriving in another this close together is one transfer. */
const PAIR_WINDOW = 5 * MINUTE;
/** With the owner's name or the receiving bank on the message, slow transfers still match. */
const NAMED_PAIR_WINDOW = 30 * MINUTE;

export function cashDirection(t: Pick<Transaction, 'direction' | 'type'>): 'In' | 'Out' {
  if (t.direction === 'In' || t.direction === 'Out') return t.direction;
  return t.type === 'income' ? 'In' : 'Out';
}

// ----- Banks -----

function resolveBank(t: Transaction): string | null {
  const stored = normalizeBankName(t.bank);
  if (stored) return stored;
  // Only repair rows the parser could not place; a manual entry without a bank stays without one.
  const unplaced = !!t.bank && (isPaymentNetwork(t.bank) || /^unknown$/i.test(t.bank.trim()));
  return unplaced || t.source === 'sms' ? bankFromSender(t.sender) : null;
}

// ----- Account numbers -----

/** The numbers in an account field: "0050/**7893" names two; phone numbers are not accounts. */
export function accountIds(account: string | null | undefined): string[] {
  return (account ?? '')
    .split('/')
    .map((part) => part.replace(/\D/g, ''))
    .filter((digits) => digits.length >= 2 && !/^(?:0020|20)?0?1[0125]\d{8}$/.test(digits))
    .map((digits) => digits.slice(-4));
}

interface IdUse {
  card: boolean;
  transfer: boolean;
}

const isCardUse = (t: Transaction) => /card|purchase|atm/i.test(t.transaction_type ?? '');
const isTransferUse = (t: Transaction) =>
  /ipn|transfer|insta/i.test(t.transaction_type ?? '') || t.category === 'ipn';

interface AccountIndex {
  /** `bank|digits` → the account digits it belongs to. */
  root(bank: string, id: string): string;
  accounts: BankAccount[];
}

function indexAccounts(rows: Transaction[], links: Record<string, string>): AccountIndex {
  const banks = new Map<string, Map<string, IdUse>>();
  const composites: Array<[string, string, string]> = [];
  for (const t of rows) {
    if (!t.bank || t.is_notice) continue;
    const ids = accountIds(t.account);
    if (ids.length === 0) continue;
    const uses = banks.get(t.bank) ?? new Map<string, IdUse>();
    banks.set(t.bank, uses);
    for (const id of ids) {
      const use = uses.get(id) ?? { card: false, transfer: false };
      use.card ||= isCardUse(t);
      use.transfer ||= isTransferUse(t);
      uses.set(id, use);
    }
    if (ids.length === 2) composites.push([t.bank, ids[0], ids[1]]);
  }

  const parents = new Map<string, string>();
  const aliases = new Map<string, string>();
  for (const [bank, uses] of banks) {
    // "50" and "0050" are the same number cut to different lengths.
    for (const short of [...uses.keys()].filter((id) => id.length < 4)) {
      const longer = [...uses.keys()].filter((id) => id.length > short.length && id.endsWith(short));
      if (longer.length !== 1) continue;
      const use = uses.get(short)!;
      const into = uses.get(longer[0])!;
      into.card ||= use.card;
      into.transfer ||= use.transfer;
      aliases.set(`${bank}|${short}`, longer[0]);
      uses.delete(short);
    }
  }
  const canonical = (bank: string, id: string) => aliases.get(`${bank}|${id}`) ?? id;
  for (const [bank, first, second] of composites) {
    const [a, b] = [canonical(bank, first), canonical(bank, second)];
    if (a !== b && !parents.has(`${bank}|${a}`)) parents.set(`${bank}|${b}`, a);
  }
  for (const [bank, uses] of banks) {
    // One number used only for transfers and one only on a card: banks write the account number on
    // InstaPay alerts and the card number on purchases, so they are the same money.
    const accounts = [...uses].filter(([, u]) => u.transfer && !u.card);
    const cards = [...uses].filter(([, u]) => u.card && !u.transfer);
    if (uses.size === 2 && accounts.length === 1 && cards.length === 1) {
      parents.set(`${bank}|${cards[0][0]}`, accounts[0][0]);
    }
  }
  // What the user chose wins over anything guessed.
  for (const [key, target] of Object.entries(links)) parents.set(key, target);

  const root = (bank: string, raw: string) => {
    let id = canonical(bank, raw);
    const seen = new Set<string>();
    while (!seen.has(id)) {
      seen.add(id);
      const next = parents.get(`${bank}|${id}`);
      if (!next || next === id || !banks.get(bank)?.has(next)) break;
      id = next;
    }
    return id;
  };

  const accounts = new Map<string, BankAccount>();
  for (const [bank, uses] of banks) {
    for (const [id, use] of uses) {
      const top = root(bank, id);
      const key = `${bank}|${top}`;
      const account = accounts.get(key) ?? { key, bank, id: top, linked: [], isCard: false };
      accounts.set(key, account);
      if (id === top) account.isCard = use.card && !use.transfer;
      else account.linked.push(id);
    }
  }
  return {
    root,
    accounts: [...accounts.values()].sort((a, b) => a.key.localeCompare(b.key)),
  };
}

// ----- Names -----

function nameTokens(name: string | null | undefined): string[] {
  return (name ?? '')
    .toLowerCase()
    .replace(/[ً-ٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .split(/\s+/)
    .filter(Boolean);
}

/** Banks mask names on transfer alerts ("Mona A*** H*****"): masked words match by prefix. */
export function namesMatch(a: string | undefined, b: string | undefined, minWords = 2): boolean {
  const left = nameTokens(a);
  const right = nameTokens(b);
  const words = Math.min(left.length, right.length);
  if (words < minWords) return false;
  // The first name has to be written out and identical.
  if (left[0] !== right[0] || left[0].includes('*') || left[0].length < 3) return false;
  return left.slice(1, words).every((word, i) => {
    const other = right[i + 1];
    const x = word.replace(/\*+$/, '');
    const y = other.replace(/\*+$/, '');
    if (!x || !y) return false;
    if (x === word && y === other) return x === y;
    if (x === word) return x.startsWith(y);
    if (y === other) return y.startsWith(x);
    return x.startsWith(y) || y.startsWith(x);
  });
}

/** Does the counterparty name the bank the money arrived at ("Banque d* C****")? */
function namesBank(entity: string | undefined, bank: string | undefined): boolean {
  if (!entity || !bank) return false;
  const words = nameTokens(entity);
  const target = nameTokens(bank);
  return (
    words.length >= 2 &&
    words.length >= target.length &&
    target.every((word, i) => word.startsWith(words[i].replace(/\*+$/, '')))
  );
}

// ----- Transfers -----

const timeOf = (t: Transaction): number | null =>
  t.time ? Date.parse(`${t.date.slice(0, 10)}T${t.time.length === 5 ? `${t.time}:00` : t.time}`) : null;

const canSend = (t: Transaction) => !t.is_notice && cashDirection(t) === 'Out' && isTransferUse(t);
const canReceive = (t: Transaction) =>
  !t.is_notice && cashDirection(t) === 'In' && !/purchase|reversal|salary|atm/i.test(t.transaction_type ?? '');

interface Pair {
  out: Transaction;
  into: Transaction;
  gap: number;
  named: boolean;
}

function findPairs(rows: Transaction[], index: AccountIndex, owners: string[]): Pair[] {
  const receiving = new Map<string, Transaction[]>();
  for (const t of rows) {
    if (!canReceive(t)) continue;
    const key = Number(t.amount).toFixed(2);
    receiving.set(key, [...(receiving.get(key) ?? []), t]);
  }

  const accountOf = (t: Transaction) => {
    const id = accountIds(t.account)[0];
    return t.bank && id ? index.root(t.bank, id) : null;
  };
  const isOwner = (name: string | undefined) => owners.some((owner) => namesMatch(name, owner));

  const candidates: Pair[] = [];
  for (const out of rows) {
    if (!canSend(out)) continue;
    const sentAt = timeOf(out);
    if (sentAt === null) continue;
    for (const into of receiving.get(Number(out.amount).toFixed(2)) ?? []) {
      const receivedAt = timeOf(into);
      if (receivedAt === null || !out.bank) continue;
      const gap = Math.abs(receivedAt - sentAt);
      const named = isOwner(out.entity) || isOwner(into.entity) || namesBank(out.entity, into.bank);
      if (gap > (named ? NAMED_PAIR_WINDOW : PAIR_WINDOW)) continue;
      const from = accountOf(out);
      const to = accountOf(into);
      if (out.bank === into.bank) {
        // Money in and out of one account is two payments, not a transfer to oneself.
        if (from && to ? from === to : !named) continue;
      }
      candidates.push({ out, into, gap, named });
    }
  }

  const used = new Set<string>();
  return candidates
    .sort((a, b) => Number(b.named) - Number(a.named) || a.gap - b.gap)
    .filter(({ out, into }) => {
      if (used.has(out.id) || used.has(into.id)) return false;
      used.add(out.id);
      used.add(into.id);
      return true;
    });
}

/** Counterparty fields that name a service or a bank rather than a person. */
const NOT_A_PERSON = /\b(?:ipn|transfer|insta\w*|bank|banque|cash|ahli|atm)\b|بنك|تحويل|كاش|الاهل[يى]/i;

/** Names seen on at least two transfers between the user's own accounts are the user's. */
function learnOwnerNames(pairs: Pair[]): string[] {
  const seen = pairs.flatMap(({ out, into }) =>
    [out.entity, into.entity]
      .filter((name): name is string => nameTokens(name).length >= 2 && !/\d/.test(name!) && !NOT_A_PERSON.test(name!))
      .map((name) => ({ name, pair: out.id })),
  );
  return [...new Set(seen.map(({ name }) => name))].filter(
    (name) => new Set(seen.filter((o) => namesMatch(name, o.name)).map((o) => o.pair)).size >= 2,
  );
}

// ----- SMS guards (declined & paired reversals) -----

const DAY_MS = 86_400_000;
const REVERSAL_LOOKBACK_DAYS = 14;

function smsTextOf(t: Transaction): string {
  return (t.original_message || t.raw_sms || '').trim();
}

const plainName = (name: string | undefined) => {
  const plain = normalizeSms(name ?? '').replace(/[^\p{L}\p{N}]/gu, '');
  return plain === 'unknown' ? '' : plain;
};

/** Whether `cand` can be the purchase that `rev` takes back. A missing detail rules nothing out. */
function couldBeReversed(rev: Transaction, cand: Transaction): boolean {
  const revIds = accountIds(rev.account);
  const candIds = accountIds(cand.account);
  if (revIds.length && candIds.length && !revIds.some((id) => candIds.includes(id))) return false;
  const a = plainName(rev.entity);
  const b = plainName(cand.entity);
  if (a && b && !a.includes(b) && !b.includes(a)) return false;
  if (cand.date?.slice(0, 10) === rev.date?.slice(0, 10) && cand.time && rev.time) {
    return cand.time.slice(0, 5) <= rev.time.slice(0, 5);
  }
  return true;
}

function dayEpoch(date: string | undefined): number {
  if (!date) return NaN;
  return Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
}

function rowChronoKey(t: Transaction): string {
  const d = (t.date ?? '').slice(0, 10);
  const rawTime = (t.time ?? '').trim();
  const time = rawTime.length === 5 ? `${rawTime}:00` : rawTime;
  return `${d}T${time}|${t.created_at ?? ''}`;
}

function applyGuards(
  placed: Transaction[],
  overrides: Record<string, TransferOverride>,
): Transaction[] {
  const result = placed.map((t) => {
    const copy = { ...t };
    delete copy.void_reason;
    return copy;
  });
  const verdicts = result.map((t) => {
    const text = smsTextOf(t);
    return text ? classifySms(text) : null;
  });

  const declinedIdx = new Set<number>();
  for (let i = 0; i < result.length; i++) {
    const t = result[i];
    if (overrides[t.id] === 'normal') {
      t.is_notice = false;
      continue;
    }
    const isDeclined =
      /^declined$/i.test((t.transaction_type ?? '').trim()) || verdicts[i] === 'declined';
    if (isDeclined) {
      declinedIdx.add(i);
      t.is_notice = true;
      t.void_reason = 'declined';
    }
  }

  const reversalIndices: number[] = [];
  for (let i = 0; i < result.length; i++) {
    const t = result[i];
    if (declinedIdx.has(i) || overrides[t.id] === 'normal') continue;
    const isReversal =
      /reversal/i.test(t.transaction_type ?? '') || verdicts[i] === 'reversal';
    if (isReversal) reversalIndices.push(i);
  }
  reversalIndices.sort((a, b) => rowChronoKey(result[a]).localeCompare(rowChronoKey(result[b])));

  const used = new Set<number>();
  for (const rIdx of reversalIndices) {
    const rev = result[rIdx];
    const revBank = (rev.bank ?? '').trim();
    const revDay = dayEpoch(rev.date);
    if (!revBank || Number.isNaN(revDay)) continue;
    const revAmount = Number(rev.amount).toFixed(2);
    const earliestDay = revDay - REVERSAL_LOOKBACK_DAYS * DAY_MS;

    let bestIdx = -1;
    let bestKey = '';
    const names = new Set<string>();
    for (let i = 0; i < result.length; i++) {
      if (i === rIdx || used.has(i)) continue;
      const cand = result[i];
      if (cand.is_notice || overrides[cand.id] === 'normal') continue;
      if (cashDirection(cand) !== 'Out') continue;
      if ((cand.bank ?? '').trim() !== revBank) continue;
      if (Number(cand.amount).toFixed(2) !== revAmount) continue;
      const candDay = dayEpoch(cand.date);
      if (Number.isNaN(candDay) || candDay < earliestDay || candDay > revDay) continue;
      if (!couldBeReversed(rev, cand)) continue;
      names.add(plainName(cand.entity));
      const key = rowChronoKey(cand);
      if (bestIdx === -1 || key.localeCompare(bestKey) >= 0) {
        bestIdx = i;
        bestKey = key;
      }
    }

    // A reversal that names no shop cannot choose between different ones: leave everything counted.
    if (bestIdx >= 0 && (plainName(rev.entity) || names.size === 1)) {
      used.add(rIdx);
      used.add(bestIdx);
      result[rIdx].is_notice = true;
      result[rIdx].void_reason = 'reversed';
      result[bestIdx].is_notice = true;
      result[bestIdx].void_reason = 'reversed';
    }
  }

  return result;
}

// ----- Entry points -----

function withBanks(rows: Transaction[]): Transaction[] {
  const placed = rows.map((t) => ({
    ...t,
    bank: resolveBank(t) ?? undefined,
    account: normalizeAccountLabel(t.account),
    is_notice: /^(?:to )?be paid (?:before|by)\b/i.test(t.entity ?? ''),
  }));
  // Still unplaced (an InstaPay alert, or a card SMS saved without a sender): the account number
  // says which bank it is.
  const owners = new Map<string, Set<string>>();
  for (const t of placed) {
    if (!t.bank) continue;
    for (const id of accountIds(t.account)) owners.set(id, (owners.get(id) ?? new Set()).add(t.bank));
  }
  return placed.map((t) => {
    if (t.bank) return t;
    const banks = owners.get(accountIds(t.account)[0] ?? '');
    return banks?.size === 1 ? { ...t, bank: [...banks][0] } : t;
  });
}

export function analyzeLedger(
  rows: Transaction[],
  { links = {}, overrides = {}, ownerNames = [], feeRules = [] }: LedgerOptions = {},
): { transactions: Transaction[]; accounts: BankAccount[] } {
  const placed = applyGuards(
    withBanks(rows).map((t) =>
      overrides[t.id] === 'normal' ? { ...t, is_notice: false } : t,
    ),
    overrides,
  );
  const index = indexAccounts(placed, links);
  const open = placed.filter((t) => !overrides[t.id]);

  const owners = [...ownerNames];
  let pairs = findPairs(open, index, owners);
  // Learned names can confirm further pairs, e.g. between two accounts at one bank.
  owners.push(...learnOwnerNames(pairs));
  pairs = findPairs(open, index, owners);

  const partner = new Map<string, string>();
  for (const { out, into } of pairs) {
    partner.set(out.id, into.id);
    partner.set(into.id, out.id);
  }

  const transactions = placed.map((t) => {
    const id = accountIds(t.account)[0];
    const toSelf =
      overrides[t.id] === 'transfer' ||
      partner.has(t.id) ||
      // The other account sends no SMS: three matching words of the user's own name are enough.
      (!overrides[t.id] && !t.is_notice && isTransferUse(t) && owners.some((o) => namesMatch(t.entity, o, 3)));
    const row = {
      ...t,
      is_self_transfer: toSelf,
      transfer_partner_id: partner.get(t.id),
      account_key: t.bank && id ? `${t.bank}|${index.root(t.bank, id)}` : undefined,
    };
    return { ...row, fee: computeFee(row, feeRules) };
  });
  return { transactions, accounts: index.accounts };
}

/**
 * Which rows count as income or spending within `list`. Across all accounts a transfer to oneself is
 * neither. Looking at one bank or account (`scoped`), money that really left or arrived counts,
 * unless both sides are inside the view.
 */
export function cashFlowFilter(list: Transaction[], scoped = false): (t: Transaction) => boolean {
  const ids = scoped ? new Set(list.map((t) => t.id)) : null;
  return (t) => {
    if (t.is_notice) return false;
    if (!t.is_self_transfer) return true;
    return !!ids && !(t.transfer_partner_id && ids.has(t.transfer_partner_id));
  };
}

/**
 * The database views total every row. Takes own-account transfers and bill reminders back out of
 * their per-day figures; a transfer never changes the balance, a reminder never should have.
 */
export function adjustDailyTotals<
  T extends { date: string; income: number | null; expense: number | null; balance: number | null },
>(days: T[], transactions: Transaction[]): T[] {
  const counts = cashFlowFilter(transactions);
  const excluded = transactions.filter((t) => !counts(t));
  const fees = transactions.filter((t) => counts(t) && (t.fee ?? 0) > 0);
  return days.map((day) => {
    let { income, expense, balance } = { income: Number(day.income) || 0, expense: Number(day.expense) || 0, balance: Number(day.balance) || 0 };
    for (const t of excluded) {
      if (t.date.slice(0, 10) !== day.date.slice(0, 10)) continue;
      const amount = Number(t.amount) || 0;
      const into = cashDirection(t) === 'In';
      if (into) income -= amount;
      else expense -= amount;
      if (t.is_notice) balance += into ? -amount : amount;
    }
    // The database views know nothing of fees: what a transfer cost comes on top of the amount.
    for (const t of fees) {
      if (t.date.slice(0, 10) !== day.date.slice(0, 10)) continue;
      expense += t.fee ?? 0;
      balance -= t.fee ?? 0;
    }
    return { ...day, income, expense, balance };
  });
}

/** The same correction for the database's per-category spending totals. */
export function adjustCategoryTotals<T extends { category: string; amount: number; tx_count: number }>(
  totals: T[],
  transactions: Transaction[],
  from: string,
  to: string,
): T[] {
  const counts = cashFlowFilter(transactions);
  const excluded = transactions.filter(
    (t) => !counts(t) && cashDirection(t) === 'Out' && t.date.slice(0, 10) >= from && t.date.slice(0, 10) <= to,
  );
  const fees = transactions.filter(
    (t) => counts(t) && (t.fee ?? 0) > 0 && t.date.slice(0, 10) >= from && t.date.slice(0, 10) <= to,
  );
  return totals
    .map((total) => {
      const rows = excluded.filter((t) => t.category === total.category);
      const fee = fees.filter((t) => t.category === total.category).reduce((sum, t) => sum + (t.fee ?? 0), 0);
      return {
        ...total,
        amount: Number(total.amount) - rows.reduce((sum, t) => sum + Number(t.amount), 0) + fee,
        tx_count: total.tx_count - rows.length,
      };
    })
    .filter((total) => total.amount > 0.005)
    .sort((a, b) => b.amount - a.amount);
}
