import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hasConsent, saveConsent } from '../consent';
import { aggregate, type SharedRow } from './aggregate.ts';
import { rememberMessages } from './learning.ts';
import { disableSharing, enableSharingByDefault, flushSamples, queueSample, readShareState, retryPendingRevoke } from './sharing.ts';
import { VOCABULARY } from './vocab.ts';

const native = vi.hoisted(() => ({ value: true }));
vi.mock('../androidAuth', () => ({ isAndroidNative: () => native.value }));
vi.mock('../supabase', () => ({ supabase: {} }));

const USER = 'u1';
const label = { kind: 'declined', direction: null } as const;
const imported = { processing_notes: 'k1' };
const remember = () =>
  rememberMessages(USER, [{ key: 'k1', sender: 'QNB', body: 'Your card ****4821 was charged EGP 12.50 at LUMEN. Balance EGP 90.00' }]);
const client = (error: { code?: string; message: string } | null) => {
  const result = Promise.resolve({ error });
  return { from: () => ({ insert: () => result, delete: () => ({ eq: () => result }) }) } as never;
};

beforeEach(() => {
  window.localStorage.clear();
  native.value = true;
});

describe('shared samples', () => {
  it('queues nothing without consent, off Android, or from stored raw text', () => {
    remember();
    expect(queueSample(USER, imported, label)).toBe(false);
    saveConsent(USER, 'smsSharing');
    native.value = false;
    expect(queueSample(USER, imported, label)).toBe(false);
    native.value = true;
    expect(queueSample(USER, { raw_sms: 'Your card was declined', sender: 'QNB' }, label)).toBe(false);
    expect(readShareState(USER).queue).toEqual([]);
  });

  it('queues redacted wording once and removes it after sending', async () => {
    remember();
    saveConsent(USER, 'smsSharing');
    expect(queueSample(USER, imported, label)).toBe(true);
    queueSample(USER, imported, label);
    const { queue } = readShareState(USER);
    expect(queue).toHaveLength(1);
    expect(queue[0].template).not.toMatch(/\d|lumen/i);
    await flushSamples(USER, client({ message: 'network' }));
    expect(readShareState(USER).queue).toHaveLength(1);
    await flushSamples(USER, client(null));
    expect(readShareState(USER).queue).toEqual([]);
  });

  it('clears the queue on opt-out and retries the server delete until it works', async () => {
    remember();
    saveConsent(USER, 'smsSharing');
    queueSample(USER, imported, label);
    window.localStorage.setItem(`lifeos_sms_corpus_queue_v1:${USER}`, JSON.stringify([{ sender: 'QNB', body: 'x' }]));
    expect(await disableSharing(USER, client({ message: 'offline' }))).toBe(false);
    expect(readShareState(USER)).toEqual({ queue: [], revokePending: true, optedOut: true });
    expect(window.localStorage.getItem(`lifeos_sms_corpus_queue_v1:${USER}`)).toBe('[]');
    expect(queueSample(USER, imported, label)).toBe(false);
    expect(await retryPendingRevoke(USER, client(null))).toBe(true);
    expect(readShareState(USER).revokePending).toBe(false);
  });
});

describe('default-on sharing', () => {
  it('stays off until the bank SMS disclosure is agreed to', async () => {
    await enableSharingByDefault(USER, client(null));
    expect(hasConsent(USER, 'smsSharing')).toBe(false);
    saveConsent(USER, 'sms');
    await enableSharingByDefault(USER, client(null));
    expect(hasConsent(USER, 'smsSharing')).toBe(true);
  });

  it('stays off after the user switches it off', async () => {
    saveConsent(USER, 'sms');
    await disableSharing(USER, client(null));
    await enableSharingByDefault(USER, client(null));
    expect(hasConsent(USER, 'smsSharing')).toBe(false);
  });

  it('enrolls existing accounts that agreed to an earlier SMS disclosure version unless opted out', async () => {
    window.localStorage.setItem(`lifeos_consent:v1:${USER}:sms`, '2026-12-01');
    await enableSharingByDefault(USER, client(null));
    expect(hasConsent(USER, 'smsSharing')).toBe(true);
  });
});

describe('aggregate', () => {
  const row = (user: number, extra: Partial<SharedRow> = {}): SharedRow => ({
    user_id: `u${user}`, sender: 'QNB', template: 'your card {ACC} was declined', kind: 'declined', direction: null, ...extra,
  });
  const users = (n: number, extra: Partial<SharedRow> = {}) => Array.from({ length: n }, (_, i) => row(i, extra));

  it('needs five different accounts', () => {
    expect(aggregate(users(4), VOCABULARY)).toEqual([]);
    expect(aggregate([...users(4), row(0)], VOCABULARY)).toEqual([]);
    expect(aggregate(users(5), VOCABULARY)).toMatchObject([{ users: 5, approved: false }]);
  });

  it('needs agreement and known wording', () => {
    const split = users(10).map((r, i) => (i < 3 ? { ...r, kind: 'other' as const } : r));
    expect(aggregate(split, VOCABULARY)).toEqual([]);
    expect(aggregate(users(5, { template: 'your card was declined mostafa' }), VOCABULARY)).toEqual([]);
  });
});
