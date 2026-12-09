/**
 * Offline sync: persist mutations and flush pending changes when back online.
 * - When online: push (replay queued mutations) and React Query will refetch.
 * - When offline: mutations are queued and replayed when online.
 *
 * Queue storage is backed by IndexedDB (modern offline storage), not localStorage.
 */

import { supabase } from './supabase';
import { idbGetOfflineQueue, idbSetOfflineQueue, type IdbQueueEntry } from '../db/indexedDb';

let lastSyncAt: string | null = null;
const LAST_SYNC_KEY = 'lifeos_last_sync_at';

function loadLastSyncFromStorage() {
  if (lastSyncAt !== null) return;
  if (typeof window === 'undefined') return;
  try {
    const stored = window.localStorage.getItem(LAST_SYNC_KEY);
    if (stored) lastSyncAt = stored;
  } catch {
    // ignore
  }
}

/** One exercise's logged sets for one date. Saving it replaces what was there. */
export interface SetSession {
  user_id: string;
  date: string;
  exercise_id: string;
  plan_exercise_id: string;
  sets: { reps: number; weight_kg: number }[];
}

/** The state one habit should have on one date. `note` is left alone when undefined. */
export interface HabitLogSet {
  habit_id: string;
  date: string;
  completed: boolean;
  skipped?: boolean;
  completed_at: string | null;
  note?: string;
}

export interface MealLogSet {
  user_id: string;
  date: string;
  meal_id: string;
  eaten: boolean;
}

export interface PrayerDone {
  prayerHabitId: string;
  habitId: string;
  date: string;
  status: 'Prayed' | 'Late' | 'Skipped' | 'Missed';
  userId?: string;
}

interface WriteError { message: string; code?: string }

/** The request never got an answer: worth queuing and sending again. */
export function isNetworkError(error: unknown): boolean {
  if (!isOnline()) return true;
  const { code, message } = (error ?? {}) as Partial<WriteError>;
  return !code && /failed to fetch|networkerror|network request|load failed|fetch failed|timeout/i.test(message ?? '');
}

/** The database can never accept this row (its parent was deleted, or the value is invalid). */
export function isPermanentError(error: unknown): boolean {
  return ['23503', '23514', '22P02'].includes((error as Partial<WriteError> | null)?.code ?? '');
}

/**
 * Sets one habit log without relying on a unique index PostgREST can name: update the row if there
 * is one, else insert and treat a duplicate as "someone else just inserted it". `changed` is true
 * only when this write flipped `completed`, so points are paid once across devices.
 */
export async function writeHabitLog(
  write: HabitLogSet,
  client: any = supabase,
  mayRetry = true,
): Promise<{ data: any; changed: boolean; error: WriteError | null }> {
  const read = await client.from('habit_logs').select('id, completed')
    .eq('habit_id', write.habit_id).eq('date', write.date).maybeSingle();
  if (read.error) return { data: null, changed: false, error: read.error };

  if (read.data) {
    const changed = Boolean(read.data.completed) !== write.completed;
    let update = client.from('habit_logs').update(write).eq('id', read.data.id);
    if (changed && typeof read.data.completed === 'boolean') update = update.eq('completed', read.data.completed);
    const { data, error } = await update.select().maybeSingle();
    // No row matched: it changed between the read and the write.
    if (!error && !data && mayRetry) return writeHabitLog(write, client, false);
    return { data, changed: changed && !!data, error };
  }

  const { data, error } = await client.from('habit_logs').insert(write).select().single();
  if (error?.code === '23505' && mayRetry) return writeHabitLog(write, client, false);
  return { data, changed: !error && write.completed, error };
}

export async function writeMealLog({ eaten, ...row }: MealLogSet) {
  return eaten
    ? supabase.from('meal_logs').upsert(row, { onConflict: 'user_id,date,meal_id' })
    : supabase.from('meal_logs').delete().eq('user_id', row.user_id).eq('date', row.date).eq('meal_id', row.meal_id);
}

/** Marks a prayer as prayed, late, skipped, or missed and updates the linked habit log. Throws on any failed step. */
export async function writePrayerDone(input: PrayerDone, client: any = supabase): Promise<void> {
  const nowIso = new Date().toISOString();
  const isComplete = input.status === 'Prayed' || input.status === 'Late';
  const prayedAt = isComplete ? nowIso : null;
  const save = async (table: string, id: string | undefined, values: Record<string, unknown>, extra: Record<string, unknown>) => {
    const query = id
      ? client.from(table).update(values).eq('id', id)
      : client.from(table).insert({ ...values, ...extra, ...(input.userId ? { user_id: input.userId } : {}) });
    const { data, error } = await query.select('id').single();
    if (error) throw error;
    return data.id as string;
  };
  const find = async (table: string, column: string, value: string) => {
    const { data, error } = await client.from(table).select('id').eq(column, value).eq('date', input.date).maybeSingle();
    if (error) throw error;
    return data?.id as string | undefined;
  };

  const prayerLogId = await save(
    'prayer_logs',
    await find('prayer_logs', 'prayer_habit_id', input.prayerHabitId),
    { status: input.status, prayed_at: prayedAt, updated_at: nowIso },
    { prayer_habit_id: input.prayerHabitId, date: input.date },
  );
  const habitValues: Record<string, unknown> = {
    completed: isComplete,
    source: 'prayer',
    ...(input.status === 'Skipped' ? { skipped: true } : {}),
  };
  const habitLogId = await save(
    'habit_logs',
    await find('habit_logs', 'habit_id', input.habitId),
    habitValues,
    { habit_id: input.habitId, date: input.date },
  );
  const { error } = await client.from('prayer_logs').update({ habit_log_id: habitLogId }).eq('id', prayerLogId);
  if (error) throw error;
}

export interface NotificationActionPayload {
  entity: 'task' | 'habit' | 'prayer';
  action: 'done' | 'skip';
  id: string;
  date?: string;
  habitId?: string;
  userId?: string;
}

/**
 * Applies a lockscreen / notification Done or Skip action atomically via `perform_notification_action`,
 * falling back to direct table writes or offline queue when needed.
 */
export async function performNotificationAction(
  client: any,
  input: NotificationActionPayload,
): Promise<{ queued: boolean }> {
  const nowIso = new Date().toISOString();
  const dateStr = input.date ? input.date.split('T')[0] : new Date().toLocaleDateString('en-CA');

  // 1. Try atomic RPC when available
  if (typeof client?.rpc === 'function') {
    try {
      const { error } = await client.rpc('perform_notification_action', {
        p_entity: input.entity,
        p_action: input.action,
        p_id: input.id,
        p_date: dateStr,
        p_habit_id: input.habitId ?? null,
      });
      if (!error) return { queued: false };
      const code = (error as { code?: string }).code;
      const msg = (error as { message?: string }).message ?? '';
      const missingRpc = code === '42883' || code === 'PGRST202' || msg.includes('perform_notification_action');
      if (!missingRpc && isNetworkError(error)) {
        // Offline / transient network error -> queue directly below
        throw error;
      }
      if (!missingRpc) {
        throw error;
      }
    } catch (err) {
      if (isNetworkError(err)) {
        await enqueueFallbackAction(input, dateStr, nowIso);
        return { queued: true };
      }
      // Fall through to direct table writes if RPC isn't deployed
    }
  }

  // 2. Direct table write fallback (+ offline queue on network failure)
  try {
    if (input.entity === 'task') {
      const payload = {
        is_completed: true,
        is_wont_do: input.action === 'skip',
        completed_at: nowIso,
      };
      const { error } = await client.from('tasks').update(payload).eq('id', input.id);
      if (error) throw error;
    } else if (input.entity === 'habit') {
      const log: HabitLogSet = {
        habit_id: input.id,
        date: dateStr,
        completed: input.action === 'done',
        ...(input.action === 'skip' ? { skipped: true } : { skipped: false }),
        completed_at: input.action === 'done' ? nowIso : null,
      };
      const { error } = await writeHabitLog(log, client);
      if (error) throw error;
    } else if (input.entity === 'prayer') {
      const prayer: PrayerDone = {
        prayerHabitId: input.id,
        habitId: input.habitId ?? '',
        date: dateStr,
        status: input.action === 'done' ? 'Prayed' : 'Skipped',
        userId: input.userId,
      };
      await writePrayerDone(prayer, client);
    }
    return { queued: false };
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueueFallbackAction(input, dateStr, nowIso);
      return { queued: true };
    }
    throw err;
  }
}

async function enqueueFallbackAction(input: NotificationActionPayload, dateStr: string, nowIso: string) {
  if (input.entity === 'task') {
    const payload = {
      is_completed: true,
      is_wont_do: input.action === 'skip',
      completed_at: nowIso,
    };
    await addToOfflineQueue({ entity: 'tasks', op: 'update', id: input.id, payload });
  } else if (input.entity === 'habit') {
    const payload: HabitLogSet = {
      habit_id: input.id,
      date: dateStr,
      completed: input.action === 'done',
      ...(input.action === 'skip' ? { skipped: true } : {}),
      completed_at: input.action === 'done' ? nowIso : null,
    };
    await queueState({ entity: 'habit_logs', op: 'set', payload });
  } else if (input.entity === 'prayer') {
    const payload: PrayerDone = {
      prayerHabitId: input.id,
      habitId: input.habitId ?? '',
      date: dateStr,
      status: input.action === 'done' ? 'Prayed' : 'Skipped',
      userId: input.userId,
    };
    await queueState({ entity: 'prayer_logs', op: 'mark', payload });
  }
}

/** Upsert first, so a failure never loses logged sets. */
export async function writeSetSession({ sets, ...session }: SetSession) {
  if (sets.length > 0) {
    const rows = sets.map((s, i) => ({ ...s, ...session, set_number: i + 1 }));
    const saved = await supabase.from('set_logs').upsert(rows, { onConflict: 'user_id,date,exercise_id,set_number' });
    if (saved.error) return saved;
  }
  return supabase.from('set_logs').delete()
    .eq('user_id', session.user_id).eq('date', session.date).eq('exercise_id', session.exercise_id)
    .gt('set_number', sets.length);
}

export type QueuedOp =
  | { entity: 'tasks'; op: 'create'; id?: string; payload: Record<string, unknown> }
  | { entity: 'tasks'; op: 'update'; id: string; payload: Record<string, unknown> }
  | { entity: 'tasks'; op: 'delete'; id: string }
  | { entity: 'task_lists'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'tags'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'habits'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'habits'; op: 'update'; id: string; payload: Record<string, unknown> }
  | { entity: 'habits'; op: 'delete'; id: string }
  | { entity: 'habit_logs'; op: 'upsert'; payload: Record<string, unknown> }
  | { entity: 'habit_logs'; op: 'set'; payload: HabitLogSet }
  | { entity: 'meal_logs'; op: 'set'; payload: MealLogSet }
  | { entity: 'prayer_logs'; op: 'mark'; payload: PrayerDone }
  | { entity: 'transactions'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'transactions'; op: 'update'; id: string; payload: Record<string, unknown> }
  | { entity: 'transactions'; op: 'delete'; id: string }
  | { entity: 'calendar_events'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'calendar_events'; op: 'update'; id: string; payload: Record<string, unknown> }
  | { entity: 'calendar_events'; op: 'delete'; id: string }
  | { entity: 'investment_transactions'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'investment_transactions'; op: 'update'; id: string; payload: Record<string, unknown> }
  | { entity: 'investment_transactions'; op: 'delete'; id: string }
  | { entity: 'inbody_scans'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'inbody_scans'; op: 'update'; id: string; payload: Record<string, unknown> }
  | { entity: 'inbody_scans'; op: 'delete'; id: string }
  | { entity: 'points_transactions'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'custom_rewards'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'custom_rewards'; op: 'update'; id: string; payload: Record<string, unknown> }
  | { entity: 'custom_rewards'; op: 'delete'; id: string }
  | { entity: 'prayer_logs'; op: 'upsert'; payload: Record<string, unknown> }
  | { entity: 'prayer_logs'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'prayer_logs'; op: 'update'; id: string; payload: Record<string, unknown> }
  | { entity: 'quran_khatmah_plans'; op: 'upsert'; payload: Record<string, unknown> }
  | { entity: 'quran_hifdh_records'; op: 'upsert'; payload: Record<string, unknown> }
  | { entity: 'notes'; op: 'create'; payload: Record<string, unknown> }
  | { entity: 'notes'; op: 'update'; id: string; payload: Record<string, unknown> }
  | { entity: 'notes'; op: 'delete'; id: string }
  | { entity: 'set_logs'; op: 'replace'; payload: SetSession };

/** Queue changes run one at a time: each rewrites the whole stored list. */
let queueEdits: Promise<unknown> = Promise.resolve();

function editQueue(edit: (queue: IdbQueueEntry[]) => IdbQueueEntry[]): Promise<void> {
  const done = queueEdits.then(async () => idbSetOfflineQueue(edit(await idbGetOfflineQueue())));
  queueEdits = done.catch(() => undefined);
  return done;
}

const newEntry = (op: QueuedOp): IdbQueueEntry => ({
  id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
  op,
  at: Date.now(),
});

export function addToOfflineQueue(op: QueuedOp): Promise<void> {
  // Best-effort persistence; most callers do not wait for it.
  return editQueue((queue) => [...queue, newEntry(op)]);
}

type StateOp = Extract<QueuedOp, { op: 'set' | 'mark' }>;

/** What a "set this state" operation is about; a newer one replaces an older one. */
function stateKey(op: QueuedOp): string | null {
  if (op.entity === 'habit_logs' && op.op === 'set') return `habit|${op.payload.habit_id}|${op.payload.date}`;
  if (op.entity === 'meal_logs' && op.op === 'set') return `meal|${op.payload.meal_id}|${op.payload.date}`;
  if (op.entity === 'prayer_logs' && op.op === 'mark') return `prayer|${op.payload.prayerHabitId}|${op.payload.date}`;
  return null;
}

export function queueState(op: StateOp): Promise<void> {
  return editQueue((queue) => [...queue.filter((e) => stateKey(e.op) !== stateKey(op)), newEntry(op)]);
}

/** After a later write reached the server, an older queued one must not overwrite it. */
export async function dropQueuedState(op: StateOp): Promise<void> {
  try {
    const queue = await idbGetOfflineQueue();
    if (queue.some((e) => stateKey(e.op) === stateKey(op))) {
      await editQueue((q) => q.filter((e) => stateKey(e.op) !== stateKey(op)));
    }
  } catch {
    // No offline storage: nothing was queued.
  }
}

export function isOnline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === true;
}

async function replayOne(entry: IdbQueueEntry): Promise<void> {
  const { entity, op } = entry.op as QueuedOp & { entity: string; op: string };
  const table = entity;

  const queued = entry.op as QueuedOp;
  if (queued.op === 'set') {
    const { error } = queued.entity === 'habit_logs'
      ? await writeHabitLog(queued.payload)
      : await writeMealLog(queued.payload);
    // A row that can never be written is dropped instead of being retried for ever.
    if (error && !isPermanentError(error)) throw new Error(`${entity}.set: ${error.message}`);
    return;
  }
  if (queued.op === 'mark') {
    try {
      await writePrayerDone(queued.payload);
    } catch (error) {
      if (!isPermanentError(error)) throw error;
    }
    return;
  }
  if (queued.op === 'replace') {
    const { error } = await writeSetSession(queued.payload);
    if (error) throw new Error(`${entity}.replace: ${error.message}`);
    return;
  }

  if (op === 'create' && 'payload' in entry.op) {
    const { error } = await supabase.from(table).insert(entry.op.payload as Record<string, unknown>).select().single();
    if (error) throw new Error(`${entity}.create: ${error.message}`);
    return;
  }

  if (op === 'update' && 'id' in entry.op && 'payload' in entry.op) {
    const { error } = await supabase.from(table).update(entry.op.payload).eq('id', entry.op.id);
    if (error) throw new Error(`${entity}.update: ${error.message}`);
    return;
  }

  if (op === 'delete' && 'id' in entry.op) {
    if (entity === 'habits') {
      const { error } = await supabase.from(table).update({ is_archived: true }).eq('id', entry.op.id);
      if (error) throw new Error(`${entity}.delete: ${error.message}`);
    } else {
      const { error } = await supabase.from(table).delete().eq('id', entry.op.id);
      if (error) throw new Error(`${entity}.delete: ${error.message}`);
    }
    return;
  }

  if (op === 'upsert' && 'payload' in entry.op) {
    const conflictCol = entity === 'quran_khatmah_plans' ? 'user_id' : 'id';
    const { error } = await supabase.from(table).upsert(entry.op.payload as Record<string, unknown>, { onConflict: conflictCol });
    if (error) throw new Error(`${entity}.upsert: ${error.message}`);
    return;
  }
}

let draining: Promise<{ processed: number; failed: number }> | null = null;

/** Process the offline queue (push to Supabase). Returns number of processed entries. */
export function processOfflineQueue(
  onProgress?: (processed: number, total: number, error?: Error) => void
): Promise<{ processed: number; failed: number }> {
  // Two drains at once would send every insert twice.
  draining ??= drainQueue(onProgress).finally(() => {
    draining = null;
  });
  return draining;
}

async function drainQueue(
  onProgress?: (processed: number, total: number, error?: Error) => void
): Promise<{ processed: number; failed: number }> {
  const queue = await idbGetOfflineQueue();
  if (queue.length === 0) return { processed: 0, failed: 0 };

  let processed = 0;
  let failed = 0;
  const sent = new Set<string>();

  for (let i = 0; i < queue.length; i++) {
    try {
      await replayOne(queue[i]);
      sent.add(queue[i].id);
      processed++;
      onProgress?.(processed, queue.length);
    } catch (e) {
      failed++;
      onProgress?.(processed, queue.length, e as Error);
    }
  }

  // Only what was sent is removed: writes queued during the drain stay.
  await editQueue((current) => current.filter((e) => !sent.has(e.id)));
  if (processed > 0) {
    const nowIso = new Date().toISOString();
    lastSyncAt = nowIso;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LAST_SYNC_KEY, nowIso);
      } catch {
        // ignore
      }
    }
  }

  return { processed, failed };
}

export function getOfflineQueueLength(): number {
  // Synchronous length is not possible with IndexedDB; return best-effort snapshot.
  // Callers that care about exact length should query processOfflineQueue or idbGetOfflineQueue directly.
  // Here we return 0 until an async path is introduced in the UI.
  return 0;
}

export function getLastSyncAt(): string | null {
  loadLastSyncFromStorage();
  return lastSyncAt;
}

export async function getOfflineQueueLengthAsync(): Promise<number> {
  const queue = await idbGetOfflineQueue();
  return queue.length;
}

