/**
 * The phone's memory of what to learn from: imported message texts, and the owner's corrections.
 * Everything stays in local storage on the device. Kept free of model code so screens that only
 * record a correction don't pull in the weights.
 */
import { normalizeDigits } from '../../../supabase/functions/_shared/smsGuard.ts';
import { fnv1a64 } from '../androidSms/dedup.ts';
import { normalizeWord } from './features.ts';
import type { LearnedExample } from './personal.ts';

const MAX_MESSAGES = 600;
const MAX_CORRECTIONS = 400;
const MAX_HISTORY = 600;
const MAX_FORMATS = 300;
/** Fewer words than this do not tell one kind of message from another. */
const MIN_FORMAT_WORDS = 3;

interface Message {
  sender: string;
  body: string;
}

interface Memory {
  /** Imported messages by dedup key, so a later edit can be tied to its text. */
  messages: Record<string, Message>;
  /** By transaction id or dedup key; a newer correction replaces the older one. */
  corrections: Record<string, LearnedExample>;
  /** Taken once from transactions saved before the phone started learning. Null until then. */
  history: LearnedExample[] | null;
  /** Wordings the owner confirmed as read, by hash: the direction they confirmed. */
  formats: Record<string, 'In' | 'Out'>;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The fields of a saved transaction that learning reads. */
export interface LearnableTransaction {
  id?: string;
  processing_notes?: string | null;
  raw_sms?: string | null;
  sender?: string | null;
  direction?: string | null;
  category?: string | null;
  entity?: string | null;
  amount?: number | string | null;
}

const keyFor = (userId: string) => `lifeos_sms_learning_v1:${userId}`;

export function readMemory(userId: string, store: Store = window.localStorage): Memory {
  try {
    const saved = JSON.parse(store.getItem(keyFor(userId)) ?? '{}') as Partial<Memory>;
    return {
      messages: saved.messages ?? {},
      corrections: saved.corrections ?? {},
      history: saved.history ?? null,
      formats: saved.formats ?? {},
    };
  } catch {
    return { messages: {}, corrections: {}, history: null, formats: {} };
  }
}

function write(userId: string, memory: Memory, store: Store): void {
  try {
    store.setItem(keyFor(userId), JSON.stringify(memory));
  } catch {
    // Storage full or blocked: the app works as before, it just doesn't learn this time.
  }
}

/** Keeps the newest entries (object keys keep insertion order). */
function newest<T>(entries: Record<string, T>, max: number): Record<string, T> {
  const all = Object.entries(entries);
  return all.length <= max ? entries : Object.fromEntries(all.slice(-max));
}

export function rememberMessages(
  userId: string,
  messages: Array<Message & { key: string }>,
  store: Store = window.localStorage,
): void {
  const memory = readMemory(userId, store);
  for (const { key, sender, body } of messages) memory.messages[key] = { sender, body };
  memory.messages = newest(memory.messages, MAX_MESSAGES);
  write(userId, memory, store);
}

export function saveHistory(userId: string, history: LearnedExample[], store: Store = window.localStorage): void {
  write(userId, { ...readMemory(userId, store), history: history.slice(0, MAX_HISTORY) }, store);
}

/**
 * A sender's wording with what changes from message to message taken out: the merchant or person,
 * and every word with a digit in it. Null when too little is left to recognise it by.
 */
export function formatSignature(sender: string, body: string, entity: string | null | undefined): string | null {
  let text = normalizeDigits(body);
  if (entity) text = text.split(normalizeDigits(entity)).join(' § ');
  const words = text
    .split(/\s+/)
    .filter((w) => w && !/\d/.test(w))
    .map(normalizeWord);
  return words.length < MIN_FORMAT_WORDS ? null : fnv1a64(`${sender.trim().toLowerCase()}|${words.join(' ')}`);
}

export function trustedDirection(
  userId: string,
  sender: string,
  body: string,
  entity: string | null,
  store: Store = window.localStorage,
): 'In' | 'Out' | null {
  const signature = formatSignature(sender, body, entity);
  return (signature && readMemory(userId, store).formats[signature]) || null;
}

/** The owner confirmed this message exactly as it was read: the same wording may be recorded. */
export function trustFormat(
  userId: string,
  message: Message & { entity: string | null; direction: 'In' | 'Out' },
  store: Store = window.localStorage,
): void {
  const signature = formatSignature(message.sender, message.body, message.entity);
  if (!signature) return;
  const memory = readMemory(userId, store);
  delete memory.formats[signature];
  memory.formats = newest({ ...memory.formats, [signature]: message.direction }, MAX_FORMATS);
  write(userId, memory, store);
}

function distrust(memory: Memory, message: Message, entity: string | null | undefined): void {
  const signature = formatSignature(message.sender, message.body, entity);
  if (signature) delete memory.formats[signature];
}

/** The owner's "this moved no money" on a message that was never recorded. */
export function recordSmsVerdict(
  userId: string,
  id: string,
  message: Message & { entity: string | null },
  kind: 'other' | 'declined',
  store: Store = window.localStorage,
): void {
  const memory = readMemory(userId, store);
  distrust(memory, message, message.entity);
  delete memory.corrections[id];
  memory.corrections[id] = { sender: message.sender, body: message.body, kind };
  memory.corrections = newest(memory.corrections, MAX_CORRECTIONS);
  write(userId, memory, store);
}

/**
 * Records an edit (`change`) or a deletion (`change` null) of a transaction that came from an SMS.
 * An edit confirms the message is a transaction with the final direction and category; a deletion
 * says it should not have been imported. Transactions without a known message are ignored.
 */
export function recordSmsCorrection(
  userId: string,
  before: LearnableTransaction | undefined,
  change: Partial<LearnableTransaction> | null,
  store: Store = window.localStorage,
): void {
  if (!before) return;
  const redirected = change?.direction !== undefined && change.direction !== before.direction;
  const reamounted = change?.amount !== undefined && Number(change.amount) !== Number(before.amount);
  const wrong = change === null || redirected || reamounted;
  // Edits to the notes and so on say nothing the model can learn.
  if (change && !reamounted && change.direction === undefined && change.category === undefined) return;
  const memory = readMemory(userId, store);
  const known = before.processing_notes ? memory.messages[before.processing_notes] : undefined;
  const message = known ?? (before.raw_sms ? { sender: before.sender ?? '', body: before.raw_sms } : undefined);
  const id = before.processing_notes || before.id;
  if (!message || !id) return;
  // A reading that had to be undone is no longer trusted.
  if (wrong) distrust(memory, message, before.entity);
  if (change && change.direction === undefined && change.category === undefined) {
    write(userId, memory, store);
    return;
  }

  const after = { ...before, ...change };
  const prev = memory.corrections[id];
  const fixedDirection = prev?.fixedDirection || redirected;
  const category =
    change && change.category !== undefined && change.category !== before.category
      ? (change.category ?? undefined)
      : prev?.category;
  delete memory.corrections[id];
  memory.corrections[id] =
    change === null
      ? { ...message, kind: 'other' }
      : {
          ...message,
          kind: 'transaction',
          direction: after.direction === 'In' || after.direction === 'Out' ? after.direction : undefined,
          category,
          ...(fixedDirection ? { fixedDirection: true } : {}),
        };
  memory.corrections = newest(memory.corrections, MAX_CORRECTIONS);
  write(userId, memory, store);
}

/** The messages the phone remembers, newest first, with what the owner said about each. */
export function rememberedSamples(userId: string, store: Store = window.localStorage) {
  const { messages, corrections } = readMemory(userId, store);
  const verdict = (c: LearnedExample | undefined) => (c?.kind ? { kind: c.kind, direction: c.direction } : undefined);
  return Object.entries(messages)
    .reverse()
    .map(([key, m]) => ({ sender: m.sender, body: m.body, owner: verdict(corrections[key]) }));
}

/** How much more a correction counts than a message from history. */
const CORRECTION_WEIGHT = 3;

const isTeachableHistoryCategory = (c: string | undefined): boolean => {
  if (!c) return false;
  const trimmed = c.trim();
  return trimmed.length > 0 && trimmed !== 'other_expense' && trimmed !== 'other_income' && trimmed !== 'ipn';
};

export function learnedExamples(userId: string, store: Store = window.localStorage): LearnedExample[] {
  const { corrections, history } = readMemory(userId, store);
  const corrected = Object.values(corrections);
  const bodies = new Set(corrected.map((c) => c.body));
  return [
    // A correction overrides what history said about the same message.
    ...(history ?? [])
      .filter((h) => !bodies.has(h.body))
      .map((h) => (h.category === undefined || isTeachableHistoryCategory(h.category) ? h : { ...h, category: undefined })),
    ...Array.from({ length: CORRECTION_WEIGHT }, () => corrected).flat(),
  ];
}
