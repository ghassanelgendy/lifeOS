/**
 * Sharing of corrected bank messages, redacted on the phone (see redact.ts). Android only, on by
 * default once the user agrees to the bank SMS disclosure, off once they switch it off, and only from the text this phone remembered at import. Free of model code.
 */
import { isAndroidNative } from '../androidAuth';
import { hasAnySmsConsent, hasConsent, revokeConsent, saveConsent } from '../consent';
import { supabase } from '../supabase';
import { readMemory, type LearnableTransaction } from './learning.ts';
import { redactSms, type SharedTemplate } from './redact.ts';

/** Version of the weights shipped with the app; bump when weights.json is retrained. */
export const MODEL_VERSION = 1;
const MAX_QUEUE = 50;

export interface SampleLabel {
  kind: 'transaction' | 'other' | 'declined';
  direction: 'In' | 'Out' | null;
}
export type Sample = SharedTemplate & SampleLabel & { model_version: number };

interface State {
  queue: Sample[];
  /** The user opted out and the server copy still has to be deleted. */
  revokePending: boolean;
  /** The user switched sharing off, so the default must not turn it back on. */
  optedOut?: boolean;
}

/** Fired when sharing is switched on or off, so an open settings switch can follow. */
export const SHARING_CHANGED = 'lifeos-sms-sharing-changed';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Client = Pick<typeof supabase, 'from'>;

const keyFor = (userId: string) => `lifeos_sms_share_v1:${userId}`;
const same = (a: Sample, b: Sample) => a.sender === b.sender && a.template === b.template;

export function readShareState(userId: string, store: Store = window.localStorage): State {
  try {
    const saved = JSON.parse(store.getItem(keyFor(userId)) ?? '{}') as Partial<State>;
    return { queue: saved.queue ?? [], revokePending: !!saved.revokePending, ...(saved.optedOut && { optedOut: true }) };
  } catch {
    return { queue: [], revokePending: false };
  }
}

function write(userId: string, state: State, store: Store): void {
  try {
    store.setItem(keyFor(userId), JSON.stringify(state));
  } catch {
    // Storage full or blocked: nothing is shared.
  }
}

function redacted(userId: string, transaction: LearnableTransaction | undefined, store: Store): SharedTemplate | null {
  const key = transaction?.processing_notes;
  // Only text imported by this phone: never `raw_sms`, which may come from other paths.
  const message = key ? readMemory(userId, store).messages[key] : undefined;
  return message ? redactSms(message.sender, message.body) : null;
}

const allowed = (userId: string) => isAndroidNative() && hasConsent(userId, 'smsSharing');

/** The exact wording that would be shared, to show the user; null when nothing would be. */
export function previewSample(userId: string, transaction: LearnableTransaction | undefined, store: Store = window.localStorage): string | null {
  return allowed(userId) ? (redacted(userId, transaction, store)?.template ?? null) : null;
}

/** The same for a message that is not a transaction (yet): the review list. */
export function previewMessage(userId: string, sender: string, body: string): string | null {
  return allowed(userId) ? (redactSms(sender, body)?.template ?? null) : null;
}

export function queueSample(userId: string, transaction: LearnableTransaction | undefined, label: SampleLabel, store: Store = window.localStorage): boolean {
  if (!allowed(userId)) return false;
  const shared = redacted(userId, transaction, store);
  if (!shared) return false;
  const sample: Sample = { ...shared, ...label, model_version: MODEL_VERSION };
  const state = readShareState(userId, store);
  write(userId, { ...state, queue: [...state.queue.filter((s) => !same(s, sample)), sample].slice(-MAX_QUEUE) }, store);
  return true;
}

export async function flushSamples(userId: string, client: Client = supabase, store: Store = window.localStorage): Promise<void> {
  try {
    for (const sample of readShareState(userId, store).queue) {
      if (!allowed(userId)) return;
      const { error } = await client.from('sms_training_samples').insert({ ...sample, user_id: userId });
      // 23505: this wording was already shared.
      if (error && error.code !== '23505') {
        if (/limit reached/i.test(error.message)) return;
        continue;
      }
      const state = readShareState(userId, store);
      write(userId, { ...state, queue: state.queue.filter((s) => !same(s, sample)) }, store);
    }
  } catch {
    // Offline: the queue is kept for next time.
  }
}

export async function enableSharing(userId: string, client: Client = supabase, store: Store = window.localStorage): Promise<boolean> {
  try {
    // A pending opt-out must finish first, or its retry would undo this opt-in.
    if (!(await retryPendingRevoke(userId, client, store))) throw new Error('opt-out pending');
    const { error } = await client.from('sms_sharing_consent').insert({ user_id: userId });
    if (error && error.code !== '23505') throw error;
    saveConsent(userId, 'smsSharing');
    write(userId, { queue: readShareState(userId, store).queue, revokePending: false }, store);
    window.dispatchEvent(new Event(SHARING_CHANGED));
    return true;
  } catch {
    revokeConsent(userId, 'smsSharing');
    return false;
  }
}

export async function disableSharing(userId: string, client: Client = supabase, store: Store = window.localStorage): Promise<boolean> {
  revokeConsent(userId, 'smsSharing');
  write(userId, { queue: [], revokePending: true, optedOut: true }, store);
  try {
    store.setItem(`lifeos_sms_corpus_queue_v1:${userId}`, '[]');
  } catch {
    // Storage full or blocked.
  }
  window.dispatchEvent(new Event(SHARING_CHANGED));
  return retryPendingRevoke(userId, client, store);
}

/** Turns sharing on for someone who agreed to the bank SMS disclosure (including older versions) and has not switched it off. */
export async function enableSharingByDefault(userId: string, client: Client = supabase, store: Store = window.localStorage): Promise<void> {
  if (!isAndroidNative() || !hasAnySmsConsent(userId, store)) return;
  if (hasConsent(userId, 'smsSharing') || readShareState(userId, store).optedOut) return;
  await enableSharing(userId, client, store);
}

/** True when no opt-out is left to finish. */
export async function retryPendingRevoke(userId: string, client: Client = supabase, store: Store = window.localStorage): Promise<boolean> {
  if (!readShareState(userId, store).revokePending) return true;
  try {
    for (const table of ['sms_ai_corpus', 'sms_training_samples', 'sms_sharing_consent'] as const) {
      const { error } = await client.from(table).delete().eq('user_id', userId);
      if (error) return false;
    }
  } catch {
    return false;
  }
  write(userId, { queue: [], revokePending: false, ...(readShareState(userId, store).optedOut && { optedOut: true }) }, store);
  return true;
}
