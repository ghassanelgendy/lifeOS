/**
 * Uploads non-personal financial SMS (sender + raw body + parser/owner labels) to `sms_ai_corpus`
 * for AI model training and sender categorization.
 *
 * - Android only (`isAndroidNative()`). Personal phone-number senders are always excluded.
 * - Enrolled automatically for accounts that consented to bank SMS (including v1/v2 legacy consent
 *   on existing accounts) unless the user switched sharing off (`optedOut`).
 * - Never blocks or throws into transaction import flows; failed chunks are queued for retry.
 */
import { isAndroidNative } from '../androidAuth';
import { isPhoneNumberSender } from '../androidSms/bankSms';
import { hasAnySmsConsent, hasConsent } from '../consent';
import { supabase } from '../supabase';
import { readMemory, type LearnableTransaction } from './learning';
import { MODEL_VERSION, readShareState } from './sharing';

export type CorpusSource = 'android_live' | 'android_backfill' | 'ios_shortcut' | 'transactions_backfill';
export type CorpusTriageKind = 'record' | 'review' | 'ignore' | 'skipped' | 'unknown';

export interface SmsCorpusEntry {
  sender: string;
  body: string;
  source: CorpusSource;
  received_at?: string | null;
  triage_kind: CorpusTriageKind;
  triage_reason?: string | null;
  parsed_bank?: string | null;
  parsed_type?: string | null;
  parsed_direction?: 'In' | 'Out' | 'None' | null;
  parsed_amount?: number | null;
  parsed_currency?: string | null;
  parsed_entity?: string | null;
  parsed_category?: string | null;
  owner_kind?: 'transaction' | 'other' | 'declined' | null;
  owner_direction?: 'In' | 'Out' | null;
  owner_category?: string | null;
  model_version?: number | null;
}

export interface CorpusOwnerLabel {
  kind: 'transaction' | 'other' | 'declined';
  direction?: 'In' | 'Out' | null;
  category?: string | null;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Client = Pick<typeof supabase, 'from'>;

const MAX_BODY_CHARS = 4000;
const UPSERT_CHUNK_SIZE = 100;
const MAX_RETRY_QUEUE = 300;
export const CORPUS_QUEUE_PREFIX = 'lifeos_sms_corpus_queue_v1:';
const MEMORY_SYNC_PREFIX = 'lifeos_sms_corpus_memory_synced_v1:';

const queueKeyFor = (userId: string) => `${CORPUS_QUEUE_PREFIX}${userId}`;
const memorySyncKeyFor = (userId: string) => `${MEMORY_SYNC_PREFIX}${userId}`;
const dedupKeyOf = (sender: string, body: string) => `${sender.trim().toLowerCase()}\n${body.trim()}`;

export function canUploadCorpus(userId: string, store: Store = window.localStorage): boolean {
  if (!userId || !isAndroidNative()) return false;
  if (readShareState(userId, store).optedOut) return false;
  return hasConsent(userId, 'smsSharing') || hasAnySmsConsent(userId, store);
}

function readQueue(userId: string, store: Store): SmsCorpusEntry[] {
  try {
    const raw = JSON.parse(store.getItem(queueKeyFor(userId)) ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw as SmsCorpusEntry[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(userId: string, entries: SmsCorpusEntry[], store: Store): void {
  try {
    store.setItem(queueKeyFor(userId), JSON.stringify(entries.slice(-MAX_RETRY_QUEUE)));
  } catch {
    // Storage full or blocked; keep transaction sync unaffected.
  }
}

export function clearCorpusQueue(userId: string, store: Store = window.localStorage): void {
  writeQueue(userId, [], store);
}

function normalizeEntries(entries: SmsCorpusEntry[]): SmsCorpusEntry[] {
  const seen = new Set<string>();
  const out: SmsCorpusEntry[] = [];
  for (const entry of entries) {
    const sender = (entry.sender ?? '').trim();
    const body = (entry.body ?? '').trim().slice(0, MAX_BODY_CHARS);
    if (!body || isPhoneNumberSender(sender)) continue;
    const key = dedupKeyOf(sender, body);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      ...entry,
      sender,
      body,
      model_version: entry.model_version ?? MODEL_VERSION,
    });
  }
  return out;
}

function toDbRow(userId: string, entry: SmsCorpusEntry) {
  return {
    user_id: userId,
    sender: entry.sender,
    body: entry.body,
    source: entry.source,
    received_at: entry.received_at ?? null,
    triage_kind: entry.triage_kind,
    triage_reason: entry.triage_reason ?? null,
    parsed_bank: entry.parsed_bank ?? null,
    parsed_type: entry.parsed_type ?? null,
    parsed_direction: entry.parsed_direction ?? null,
    parsed_amount: entry.parsed_amount ?? null,
    parsed_currency: entry.parsed_currency ?? null,
    parsed_entity: entry.parsed_entity ?? null,
    parsed_category: entry.parsed_category ?? null,
    owner_kind: entry.owner_kind ?? null,
    owner_direction: entry.owner_direction ?? null,
    owner_category: entry.owner_category ?? null,
    model_version: entry.model_version ?? MODEL_VERSION,
  };
}

function enqueueFailed(userId: string, failed: SmsCorpusEntry[], store: Store): void {
  if (failed.length === 0) return;
  const merged = normalizeEntries([...readQueue(userId, store), ...failed]);
  writeQueue(userId, merged, store);
}

/**
 * Upserts financial SMS entries into `sms_ai_corpus` in 100-row batches.
 * Failed chunks are persisted to a local retry queue; never throws.
 */
export async function uploadCorpusEntries(
  userId: string,
  entries: SmsCorpusEntry[],
  client: Client = supabase,
  store: Store = window.localStorage,
): Promise<{ uploaded: number; queued: number }> {
  if (!canUploadCorpus(userId, store) || entries.length === 0) {
    return { uploaded: 0, queued: 0 };
  }
  const clean = normalizeEntries(entries);
  if (clean.length === 0) return { uploaded: 0, queued: 0 };

  let uploaded = 0;
  const failed: SmsCorpusEntry[] = [];
  for (let i = 0; i < clean.length; i += UPSERT_CHUNK_SIZE) {
    const chunk = clean.slice(i, i + UPSERT_CHUNK_SIZE);
    try {
      const rows = chunk.map((entry) => toDbRow(userId, entry));
      const { error } = await client
        .from('sms_ai_corpus')
        .upsert(rows, { onConflict: 'user_id,content_hash', ignoreDuplicates: true });
      if (error) {
        failed.push(...chunk);
      } else {
        uploaded += chunk.length;
      }
    } catch {
      failed.push(...chunk);
    }
  }

  if (failed.length > 0) enqueueFailed(userId, failed, store);
  return { uploaded, queued: failed.length };
}

/** Retries any corpus entries that previously failed to upload (e.g. while offline). */
export async function flushCorpusQueue(
  userId: string,
  client: Client = supabase,
  store: Store = window.localStorage,
): Promise<void> {
  if (!canUploadCorpus(userId, store)) return;
  const pending = readQueue(userId, store);
  if (pending.length === 0) return;
  writeQueue(userId, [], store);
  await uploadCorpusEntries(userId, pending, client, store);
}

/**
 * One-time upload of already-remembered device messages (from older APK updates) into `sms_ai_corpus`.
 */
export async function syncRememberedMessagesToCorpus(
  userId: string,
  client: Client = supabase,
  store: Store = window.localStorage,
): Promise<void> {
  if (!canUploadCorpus(userId, store)) return;
  try {
    if (store.getItem(memorySyncKeyFor(userId)) === '1') return;
  } catch {
    return;
  }

  const memory = readMemory(userId, store);
  const entries: SmsCorpusEntry[] = Object.entries(memory.messages).map(([key, m]) => {
    const correction = memory.corrections[key];
    const ownerKind =
      correction?.kind === 'transaction' || correction?.kind === 'other' || correction?.kind === 'declined'
        ? correction.kind
        : null;
    return {
      sender: m.sender,
      body: m.body,
      source: 'android_backfill',
      triage_kind: 'record',
      owner_kind: ownerKind,
      owner_direction: correction?.direction ?? null,
      owner_category: correction?.category ?? null,
      model_version: MODEL_VERSION,
    };
  });

  if (entries.length === 0) {
    try {
      store.setItem(memorySyncKeyFor(userId), '1');
    } catch {
      // Ignore storage failures.
    }
    return;
  }

  const res = await uploadCorpusEntries(userId, entries, client, store);
  if (res.queued === 0) {
    try {
      store.setItem(memorySyncKeyFor(userId), '1');
    } catch {
      // Ignore storage failures.
    }
  }
}

/** Updates (or inserts) the owner's classification/correction label on an `sms_ai_corpus` row. */
export async function updateCorpusOwnerLabel(
  userId: string,
  sender: string,
  body: string,
  label: CorpusOwnerLabel,
  client: Client = supabase,
  store: Store = window.localStorage,
): Promise<void> {
  if (!canUploadCorpus(userId, store)) return;
  const cleanSender = (sender ?? '').trim();
  const cleanBody = (body ?? '').trim().slice(0, MAX_BODY_CHARS);
  if (!cleanBody || isPhoneNumberSender(cleanSender)) return;

  const patch = {
    owner_kind: label.kind,
    owner_direction: label.direction ?? null,
    owner_category: label.category ?? null,
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await client
      .from('sms_ai_corpus')
      .update(patch)
      .eq('user_id', userId)
      .eq('sender', cleanSender)
      .eq('body', cleanBody)
      .select('id');

    if (!error && Array.isArray(data) && data.length > 0) return;

    await client
      .from('sms_ai_corpus')
      .upsert(
        {
          ...toDbRow(userId, {
            sender: cleanSender,
            body: cleanBody,
            source: 'android_live',
            triage_kind: label.kind === 'transaction' ? 'record' : 'review',
            owner_kind: label.kind,
            owner_direction: label.direction ?? null,
            owner_category: label.category ?? null,
            model_version: MODEL_VERSION,
          }),
          updated_at: patch.updated_at,
        },
        { onConflict: 'user_id,content_hash', ignoreDuplicates: true },
      );
  } catch {
    // Non-blocking: corrections remain stored locally even if offline.
  }
}

/** Resolves the remembered SMS body for a transaction and updates its owner label in `sms_ai_corpus`. */
export async function updateCorpusFromTransaction(
  userId: string,
  transaction: LearnableTransaction | undefined,
  label: CorpusOwnerLabel,
  client: Client = supabase,
  store: Store = window.localStorage,
): Promise<void> {
  if (!transaction || !canUploadCorpus(userId, store)) return;
  const key = transaction.processing_notes;
  const remembered = key ? readMemory(userId, store).messages[key] : undefined;
  const sender = remembered?.sender ?? transaction.sender ?? '';
  const body = remembered?.body ?? transaction.raw_sms ?? '';
  if (!body.trim()) return;
  await updateCorpusOwnerLabel(userId, sender, body, label, client, store);
}
