import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readMemory, recordSmsCorrection, rememberedSamples, rememberMessages, trustedDirection } from '../smsModel/learning';
import { createSeenStore, type ExistingSmsRow } from './dedup';
import { ingestPendingSms, type SmsTransactionInsert } from './ingest';
import { confirmReview, dismissReview, type ReviewDecision } from './reviewActions';
import { createReviewStore, MAX_REVIEW, type ReviewItem } from './reviewStore';

const shared = vi.hoisted(() => ({ queueSample: vi.fn(() => false), flushSamples: vi.fn() }));
vi.mock('../smsModel/sharing', () => shared);

const BODY = (amount: number) => `Your card was charged EGP ${amount}.00 at GREEN OLIVE BAKERY today`;
const AT = new Date(2026, 10, 12, 14, 32).getTime();

function phone() {
  let saved: string | null = null;
  const storage = { get: async () => saved, set: async (v: string) => void (saved = v) };
  const store = createReviewStore(storage);
  const seen = createSeenStore(window.localStorage, 'u');
  const rows: ExistingSmsRow[] = [];
  const insert = vi.fn(async (next: SmsTransactionInsert[]) => void rows.push(...next));
  const fetchContext = async () => ({ existing: [...rows], rules: [] });
  const receive = (id: string, amount: number, timestamp = AT) => {
    let queue = [{ id, userId: 'u', sender: 'KESTREL', body: BODY(amount), timestamp }];
    return ingestPendingSms({
      userId: 'u',
      readPending: async () => queue,
      acknowledge: async () => void (queue = []),
      fetchContext,
      insert,
      seen,
      review: store,
      remember: (messages) => rememberMessages('u', messages),
      trusted: (sender, body, entity) => trustedDirection('u', sender, body, entity),
    });
  };
  return { storage, store, rows, insert, receive, deps: { userId: 'u', fetchContext, insert, seen, store } };
}

const asRead = (item: ReviewItem): ReviewDecision => ({
  amount: item.amount!,
  direction: item.direction!,
  entity: item.entity ?? '',
  category: 'food',
});

beforeEach(() => {
  window.localStorage.clear();
  shared.queueSample.mockClear();
});

describe('review list', () => {
  const item = (i: number) => ({ id: `m${i}`, key: `k${i}`, userId: 'u', timestamp: i }) as ReviewItem;

  it('is bounded, keeps the newest, refuses repeats and survives a restart', async () => {
    const { store, storage } = phone();
    await store.add(Array.from({ length: MAX_REVIEW + 5 }, (_, i) => item(i)));
    expect(await store.add([item(MAX_REVIEW), { ...item(999), key: `k${MAX_REVIEW}` }])).toBe(0);
    const reopened = await createReviewStore(storage).list('u');
    expect(reopened).toHaveLength(MAX_REVIEW);
    expect(reopened[reopened.length - 1].id).toBe('m5');
    expect(await createReviewStore(storage).list('someone else')).toEqual([]);
  });

  it('does not write over a list it could not read', async () => {
    const set = vi.fn();
    const store = createReviewStore({ get: async () => Promise.reject(new Error('bridge')), set });
    await expect(store.add([item(1)])).rejects.toThrow('bridge');
    expect(set).not.toHaveBeenCalled();
  });
});

describe('confirming and dismissing', () => {
  it('records once, learns, and trusts the same wording next time', async () => {
    const p = phone();
    await p.receive('a', 67);
    const [item] = await p.store.list('u');
    expect(await confirmReview(item, asRead(item), p.deps)).toBe('added');
    expect(p.rows).toHaveLength(1);
    expect(p.rows[0]).toMatchObject({ amount: 67, direction: 'Out', processing_notes: item.key, source: 'sms' });
    expect(p.rows[0]).not.toHaveProperty('raw_sms');
    expect(await p.store.list('u')).toEqual([]);
    expect(Object.values(readMemory('u').corrections)[0]).toMatchObject({ kind: 'transaction', direction: 'Out', category: 'food' });
    expect(rememberedSamples('u')).toHaveLength(1);

    expect(await p.receive('a', 67)).toMatchObject({ imported: 0, review: 0, duplicates: 1 });
    expect(await p.receive('b', 81, AT + 3_600_000)).toMatchObject({ imported: 1, review: 0 });

    // Deleting what was recorded by trust withdraws it.
    recordSmsCorrection('u', p.rows[1] as never, null);
    expect(await p.receive('c', 92, AT + 7_200_000)).toMatchObject({ imported: 0, review: 1 });
  });

  it('does not trust a reading the owner had to change', async () => {
    const p = phone();
    await p.receive('a', 67);
    const [item] = await p.store.list('u');
    await confirmReview(item, { ...asRead(item), amount: 76 }, p.deps);
    expect(await p.receive('b', 81, AT + 3_600_000)).toMatchObject({ imported: 0, review: 1 });
  });

  it('shares a changed direction only through the opt-in queue', async () => {
    const p = phone();
    await p.receive('a', 67);
    const [item] = await p.store.list('u');
    await confirmReview(item, { ...asRead(item), direction: 'In' }, p.deps);
    expect(shared.queueSample).toHaveBeenCalledWith('u', { processing_notes: item.key }, { kind: 'transaction', direction: 'In' });
  });

  it('adds nothing when the row is there already', async () => {
    const p = phone();
    await p.receive('a', 67);
    const [item] = await p.store.list('u');
    p.rows.push({ amount: 67, date: '2026-11-12', processing_notes: item.key });
    expect(await confirmReview(item, asRead(item), p.deps)).toBe('duplicate');
    expect(p.insert).not.toHaveBeenCalled();
    expect(await p.store.list('u')).toEqual([]);
  });

  it('keeps the message when the upload fails or no amount is given', async () => {
    const p = phone();
    await p.receive('a', 67);
    const [item] = await p.store.list('u');
    await expect(confirmReview(item, { ...asRead(item), amount: NaN }, p.deps)).rejects.toThrow();
    p.insert.mockRejectedValueOnce(new Error('offline'));
    await expect(confirmReview(item, asRead(item), p.deps)).rejects.toThrow('offline');
    expect(await p.store.list('u')).toHaveLength(1);
  });

  it.each(['other', 'declined'] as const)('dismissed as %s: nothing recorded, learned, never offered again', async (kind) => {
    const p = phone();
    await p.receive('a', 67);
    const [item] = await p.store.list('u');
    await dismissReview(item, kind, p.deps);
    expect(p.insert).not.toHaveBeenCalled();
    expect(Object.values(readMemory('u').corrections)).toEqual([{ sender: 'KESTREL', body: BODY(67), kind }]);
    expect(await p.receive('a', 67)).toMatchObject({ review: 0, duplicates: 1 });
    expect(shared.queueSample).toHaveBeenCalledWith('u', { processing_notes: item.key }, { kind, direction: null });
  });

  it('records once when the same message is confirmed twice, even while the first upload is running', async () => {
    const p = phone();
    await p.receive('a', 67);
    const [item] = await p.store.list('u');
    // The screen was left and reopened on a slow connection: a second tap on the same message.
    const both = await Promise.all([confirmReview(item, asRead(item), p.deps), confirmReview(item, asRead(item), p.deps)]);
    expect(both).toEqual(['added', 'duplicate']);
    expect(await confirmReview(item, asRead(item), p.deps)).toBe('duplicate');
    expect(p.rows).toHaveLength(1);
  });

  it('can be confirmed after a failed upload, and a backfill does not bring it back', async () => {
    const p = phone();
    await p.receive('a', 67);
    const [item] = await p.store.list('u');
    p.insert.mockRejectedValueOnce(new Error('offline'));
    await expect(confirmReview(item, asRead(item), p.deps)).rejects.toThrow('offline');
    expect(await confirmReview(item, asRead(item), p.deps)).toBe('added');
    expect(await p.receive('a', 67)).toMatchObject({ imported: 0, review: 0 });
    // The same message under another queue id is still known by its identity.
    expect(await p.receive('z', 67)).toMatchObject({ imported: 0, review: 0, duplicates: 1 });
    expect(p.rows).toHaveLength(1);
  });
});
