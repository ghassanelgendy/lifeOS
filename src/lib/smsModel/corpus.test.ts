import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveConsent } from '../consent';
import {
  canUploadCorpus,
  flushCorpusQueue,
  syncRememberedMessagesToCorpus,
  updateCorpusOwnerLabel,
  uploadCorpusEntries,
  type SmsCorpusEntry,
} from './corpus';
import { rememberMessages } from './learning';
import { disableSharing } from './sharing';

const native = vi.hoisted(() => ({ value: true }));
vi.mock('../androidAuth', () => ({ isAndroidNative: () => native.value }));
vi.mock('../supabase', () => ({ supabase: {} }));

const USER = 'user-corpus-1';

function mockClient(opts: { upsertError?: { message: string } | null; updatedRows?: unknown[] } = {}) {
  const upserts: Array<{ rows: unknown[]; options: unknown }> = [];
  const updates: Array<{ patch: unknown; eqs: Array<[string, unknown]> }> = [];
  const client = {
    from: vi.fn((table: string) => ({
      upsert: vi.fn(async (rows: unknown[], options: unknown) => {
        upserts.push({ rows, options });
        return { error: opts.upsertError ?? null };
      }),
      update: vi.fn((patch: unknown) => {
        const eqs: Array<[string, unknown]> = [];
        const chain = {
          eq: vi.fn((col: string, val: unknown) => {
            eqs.push([col, val]);
            return chain;
          }),
          select: vi.fn(async () => {
            updates.push({ patch, eqs });
            return { data: opts.updatedRows ?? [{ id: 'row-1' }], error: null };
          }),
        };
        return chain;
      }),
      delete: vi.fn(() => ({
        eq: vi.fn(async () => ({ error: null })),
      })),
      insert: vi.fn(async () => ({ error: null })),
      _table: table,
    })),
  };
  return { client: client as never, upserts, updates };
}

beforeEach(() => {
  window.localStorage.clear();
  native.value = true;
});

describe('sms_ai_corpus', () => {
  it('allows upload for current or legacy v1/v2 SMS consent unless opted out or non-Android', async () => {
    expect(canUploadCorpus(USER)).toBe(false);

    window.localStorage.setItem(`lifeos_consent:v1:${USER}:sms`, '2026-06-01T00:00:00.000Z');
    expect(canUploadCorpus(USER)).toBe(true);

    native.value = false;
    expect(canUploadCorpus(USER)).toBe(false);
    native.value = true;

    await disableSharing(USER, mockClient().client);
    expect(canUploadCorpus(USER)).toBe(false);
  });

  it('filters out phone-number senders, deduplicates within a batch, and uploads sender + raw body', async () => {
    saveConsent(USER, 'sms');
    const { client, upserts } = mockClient();
    const entries: SmsCorpusEntry[] = [
      { sender: '+201001234567', body: 'Sent EGP 100', source: 'android_backfill', triage_kind: 'ignore' },
      { sender: 'CIB', body: 'Purchase EGP 450 at CARREFOUR', source: 'android_backfill', triage_kind: 'record', parsed_category: 'food' },
      { sender: 'cib', body: 'Purchase EGP 450 at CARREFOUR', source: 'android_backfill', triage_kind: 'record' },
      { sender: 'NEWBANK', body: 'OTP 123456 for EGP 50', source: 'android_live', triage_kind: 'ignore', triage_reason: 'otp' },
    ];

    const res = await uploadCorpusEntries(USER, entries, client);
    expect(res).toEqual({ uploaded: 2, queued: 0 });
    expect(upserts).toHaveLength(1);
    expect(upserts[0].options).toEqual({ onConflict: 'user_id,content_hash', ignoreDuplicates: true });
    expect(upserts[0].rows).toEqual([
      expect.objectContaining({
        user_id: USER,
        sender: 'CIB',
        body: 'Purchase EGP 450 at CARREFOUR',
        parsed_category: 'food',
        triage_kind: 'record',
      }),
      expect.objectContaining({
        user_id: USER,
        sender: 'NEWBANK',
        body: 'OTP 123456 for EGP 50',
        triage_kind: 'ignore',
        triage_reason: 'otp',
      }),
    ]);
  });

  it('queues failed uploads offline and flushes them when online', async () => {
    saveConsent(USER, 'sms');
    const failing = mockClient({ upsertError: { message: 'network error' } });
    const entry: SmsCorpusEntry = {
      sender: 'QNB',
      body: 'Charged EGP 99.00 at AMAZON',
      source: 'android_live',
      triage_kind: 'record',
    };

    const first = await uploadCorpusEntries(USER, [entry], failing.client);
    expect(first).toEqual({ uploaded: 0, queued: 1 });

    const working = mockClient();
    await flushCorpusQueue(USER, working.client);
    expect(working.upserts).toHaveLength(1);
    expect(working.upserts[0].rows[0]).toMatchObject({ sender: 'QNB', body: 'Charged EGP 99.00 at AMAZON' });

    // Second flush is a no-op because queue was cleared.
    await flushCorpusQueue(USER, working.client);
    expect(working.upserts).toHaveLength(1);
  });

  it('migrates already-remembered device messages once for existing accounts', async () => {
    window.localStorage.setItem(`lifeos_consent:v2:${USER}:sms`, '2026-12-01T00:00:00.000Z');
    rememberMessages(USER, [
      { key: 'android-sms:1', sender: 'NBE', body: 'تم خصم 250 جم لدى كارفور' },
      { key: 'android-sms:2', sender: 'InstaPay', body: 'You received EGP 500 from Ahmed' },
    ]);

    const { client, upserts } = mockClient();
    await syncRememberedMessagesToCorpus(USER, client);
    expect(upserts).toHaveLength(1);
    expect(upserts[0].rows).toHaveLength(2);
    expect(upserts[0].rows[0]).toMatchObject({ sender: 'NBE', source: 'android_backfill' });

    // Already marked done, so subsequent runs don't re-upload.
    await syncRememberedMessagesToCorpus(USER, client);
    expect(upserts).toHaveLength(1);
  });

  it('updates owner label on existing row or inserts when missing', async () => {
    saveConsent(USER, 'sms');
    const existing = mockClient({ updatedRows: [{ id: 'row-1' }] });
    await updateCorpusOwnerLabel(USER, 'CIB', 'Charged EGP 200', { kind: 'transaction', direction: 'Out', category: 'food' }, existing.client);
    expect(existing.updates).toHaveLength(1);
    expect(existing.upserts).toHaveLength(0);

    const missing = mockClient({ updatedRows: [] });
    await updateCorpusOwnerLabel(USER, 'CIB', 'Charged EGP 200', { kind: 'other', direction: null }, missing.client);
    expect(missing.updates).toHaveLength(1);
    expect(missing.upserts).toHaveLength(1);
  });
});
