import { describe, expect, it, vi } from 'vitest';
import { createSeenStore, matchesExistingRow, smsDedupKey, type ExistingSmsRow, type SmsIdentity } from './dedup';
import { ingestPendingSms, resolvedKey, SMS_PAGE_SIZE, type PendingSms, type SmsTransactionInsert } from './ingest';
import { createReviewStore } from './reviewStore';
import { IGNORED_SAMPLES, TRANSACTION_SAMPLES, type SmsSample } from './smsSamples';
import type { TransactionRule } from '../../../supabase/functions/_shared/smsParsing.ts';
import type { SmsModel } from '../smsModel/model.ts';
import type { PersonalPrediction } from '../smsModel/personal.ts';

const AT = new Date(2026, 10, 12, 14, 32, 5).getTime();

const sms = (sample: SmsSample, id: string, extra: Partial<PendingSms> = {}): PendingSms => ({
  id,
  userId: 'user-1',
  sender: sample.sender,
  body: sample.body,
  timestamp: AT,
  ...extra,
});

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

function fakeModel(predictedCategory: string, confidence = 0.99): SmsModel {
  return {
    predict: () =>
      ({
        kind: { value: 'transaction', confidence: 0.99 },
        direction: { value: 'Out', confidence: 0.99 },
        bank: { value: 'QNB', confidence: 0.99 },
        amount: null,
        balance: null,
        party: null,
        account: null,
        category: { value: predictedCategory, confidence },
        familiar: true,
        ownerDirection: null,
      }) as PersonalPrediction,
  };
}

/** A fake device queue + database. */
function world(options: { existing?: ExistingSmsRow[]; rules?: TransactionRule[]; model?: SmsModel } = {}) {
  let queue: PendingSms[] = [];
  const db: ExistingSmsRow[] = [...(options.existing ?? [])];
  const inserted: SmsTransactionInsert[] = [];
  let saved: string | null = null;
  const storage = { get: vi.fn(async () => saved), set: vi.fn(async (v: string) => void (saved = v)) };
  const review = createReviewStore(storage);
  const deps = {
    review,
    userId: 'user-1',
    readPending: vi.fn(async (limit: number) => queue.slice(0, limit)),
    acknowledge: vi.fn(async (ids: string[]) => {
      queue = queue.filter((m) => !ids.includes(m.id));
    }),
    fetchContext: vi.fn(async () => ({ existing: [...db], rules: options.rules ?? [] })),
    insert: vi.fn(async (rows: SmsTransactionInsert[]) => {
      inserted.push(...rows);
      db.push(...rows);
    }),
    seen: createSeenStore(memoryStorage(), 'user-1'),
    ...(options.model ? { loadModel: vi.fn(async () => options.model!) } : {}),
  };
  return { deps, inserted, storage, listed: () => review.list('user-1'), push: (...m: PendingSms[]) => queue.push(...m), queued: () => queue.length };
}

describe('smsDedupKey', () => {
  const base: SmsIdentity = { sender: 'CIB', amount: 450, currency: 'EGP', timestamp: AT, account: '****1234', reference: null };

  it('is stable within the minute and ignores sender case', () => {
    expect(smsDedupKey(base)).toMatch(/^android-sms:[0-9a-f]{16}$/);
    expect(smsDedupKey({ ...base, sender: 'cib', timestamp: AT + 30_000 })).toBe(smsDedupKey(base));
  });

  it.each<Partial<SmsIdentity>>([
    { sender: 'NBE' },
    { amount: 450.01 },
    { currency: 'USD' },
    { timestamp: AT + 60_000 },
    { account: '****9999' },
    { reference: 'AB12' },
  ])('changes with %o', (change) => {
    expect(smsDedupKey({ ...base, ...change })).not.toBe(smsDedupKey(base));
  });
});

describe('matchesExistingRow', () => {
  const candidate = { key: 'android-sms:aaaa', amount: 450, direction: 'Out', account: '****1234', date: '2026-11-12', times: ['14:32'] };
  const edgeRow: ExistingSmsRow = { amount: '450.00', date: '2026-11-12', time: '14:32:00', direction: 'Out', account: '****1234', source: 'sms' };

  it('matches a row the edge function already wrote for the same message', () => {
    expect(matchesExistingRow(candidate, edgeRow)).toBe(true);
    expect(matchesExistingRow(candidate, { ...edgeRow, time: null })).toBe(true);
  });

  it('keeps different or hand-entered transactions apart', () => {
    expect(matchesExistingRow(candidate, { ...edgeRow, source: null })).toBe(false);
    expect(matchesExistingRow(candidate, { ...edgeRow, amount: 451 })).toBe(false);
    expect(matchesExistingRow(candidate, { ...edgeRow, direction: 'In' })).toBe(false);
    expect(matchesExistingRow(candidate, { ...edgeRow, time: '18:00:00' })).toBe(false);
    expect(matchesExistingRow(candidate, { ...edgeRow, account: '****0000' })).toBe(false);
    expect(matchesExistingRow(candidate, { ...edgeRow, processing_notes: 'android-sms:bbbb' })).toBe(false);
  });
});

describe('ingestPendingSms', () => {
  it('uploads parsed fields only, never the message text', async () => {
    const w = world();
    w.push(sms(TRANSACTION_SAMPLES.cibCardPurchaseEn, 'a'));
    await ingestPendingSms(w.deps);

    expect(w.inserted).toHaveLength(1);
    expect(w.inserted[0]).toMatchObject({
      user_id: 'user-1',
      type: 'expense',
      category: 'food',
      amount: 450,
      description: 'CARREFOUR MAADI',
      date: '2026-11-12',
      time: '14:32:05',
      bank: 'CIB',
      direction: 'Out',
      account: '****1234',
      source: 'sms',
      sender: 'CIB',
      cash_flow: 'Cash Out (-)',
    });
    expect(w.inserted[0]).not.toHaveProperty('raw_sms');
    expect(w.inserted[0]).not.toHaveProperty('original_message');
    expect(JSON.stringify(w.inserted)).not.toContain('Available limit');
    expect(w.queued()).toBe(0);
  });

  it('acknowledges OTPs, promotions and other users without any network call', async () => {
    const w = world();
    w.push(
      sms(IGNORED_SAMPLES.otpWithAmountEn, 'a'),
      sms(IGNORED_SAMPLES.promoWalletAr, 'b'),
      sms(TRANSACTION_SAMPLES.cibCreditEn, 'c', { userId: 'someone-else' }),
    );
    const result = await ingestPendingSms(w.deps);

    expect(result).toEqual({ imported: 0, duplicates: 0, ignored: 2, review: 0 });
    expect(w.deps.fetchContext).not.toHaveBeenCalled();
    expect(w.deps.insert).not.toHaveBeenCalled();
    expect(w.queued()).toBe(0);
  });

  it('makes no network call for an empty queue', async () => {
    const w = world();
    await ingestPendingSms(w.deps);
    expect(w.deps.fetchContext).not.toHaveBeenCalled();
  });

  it('treats replays as no-ops, within a batch and across runs', async () => {
    const w = world();
    w.push(sms(TRANSACTION_SAMPLES.qnbCardPurchaseEn, 'a'), sms(TRANSACTION_SAMPLES.qnbCardPurchaseEn, 'b'));
    expect(await ingestPendingSms(w.deps)).toMatchObject({ imported: 1, duplicates: 1 });

    w.push(sms(TRANSACTION_SAMPLES.qnbCardPurchaseEn, 'c'));
    expect(await ingestPendingSms(w.deps)).toMatchObject({ imported: 0, duplicates: 1 });
    expect(w.inserted).toHaveLength(1);
  });

  it('checks existing rows, so a fresh install does not import again', async () => {
    const first = world();
    first.push(sms(TRANSACTION_SAMPLES.hsbcIpnInEn, 'a'));
    await ingestPendingSms(first.deps);

    const reinstalled = world({ existing: first.inserted });
    reinstalled.push(sms(TRANSACTION_SAMPLES.hsbcIpnInEn, 'a'));
    expect(await ingestPendingSms(reinstalled.deps)).toMatchObject({ imported: 0, duplicates: 1 });
    expect(reinstalled.deps.insert).not.toHaveBeenCalled();
    expect(reinstalled.queued()).toBe(0);
  });

  it('imports two real purchases of the same amount made at different times', async () => {
    const w = world();
    w.push(
      sms(TRANSACTION_SAMPLES.qnbCardPurchaseEn, 'a'),
      sms(TRANSACTION_SAMPLES.qnbCardPurchaseEn, 'b', { timestamp: AT + 120_000 }),
    );
    expect(await ingestPendingSms(w.deps)).toMatchObject({ imported: 2 });
  });

  it('keeps messages queued when the upload fails, and imports them on the next run', async () => {
    const w = world();
    w.push(sms(TRANSACTION_SAMPLES.nbeCardPurchaseAr, 'a'));
    w.deps.insert.mockRejectedValueOnce(new Error('offline'));
    await expect(ingestPendingSms(w.deps)).rejects.toThrow('offline');
    expect(w.queued()).toBe(1);

    expect(await ingestPendingSms(w.deps)).toMatchObject({ imported: 1 });
    expect(w.queued()).toBe(0);
  });

  it('applies user rules and skips a broken one', async () => {
    const w = world({
      rules: [
        { entity_pattern: '(', category: 'health', type: 'expense' },
        { entity_pattern: 'talabat', category: 'entertainment', type: 'expense' },
      ],
    });
    w.push(sms(TRANSACTION_SAMPLES.qnbCardPurchaseEn, 'a'));
    await ingestPendingSms(w.deps);
    expect(w.inserted[0].category).toBe('entertainment');
  });

  it('drains a backfill larger than one page', async () => {
    const w = world();
    const count = SMS_PAGE_SIZE + 5;
    for (let i = 0; i < count; i++) {
      w.push(sms(TRANSACTION_SAMPLES.qnbCardPurchaseEn, `m${i}`, { timestamp: AT - i * 3_600_000 }));
    }
    expect(await ingestPendingSms(w.deps)).toMatchObject({ imported: count });
    expect(w.deps.insert).toHaveBeenCalledTimes(2);
  });

  it('keeps curated merchant category even when the model predicts another at high confidence', async () => {
    const w = world({ model: fakeModel('shopping', 0.99) });
    w.push(sms(TRANSACTION_SAMPLES.qnbCardPurchaseEn, 'a'));
    await ingestPendingSms(w.deps);

    expect(w.inserted).toHaveLength(1);
    expect(w.inserted[0].entity).toBe('TALABAT');
    expect(w.inserted[0].category).toBe('food');
  });

  it('never lets the model override a reversal category', async () => {
    const w = world({ model: fakeModel('salary', 0.99) });
    w.push({
      id: 'rev-1',
      userId: 'user-1',
      sender: 'QNB',
      body: 'Your Debit Card ****1473 transaction @ TALABAT with amount EGP 320.50 has been reversed',
      timestamp: AT,
    });
    await ingestPendingSms(w.deps);

    expect(w.inserted).toHaveLength(1);
    expect(w.inserted[0].transaction_type).toBe('Reversal');
    expect(w.inserted[0].type).toBe('income');
    expect(w.inserted[0].category).toBe('other_income');
  });

  it('collects recorded, review, ignored, and duplicate financial SMS for AI corpus while skipping phone senders', async () => {
    const collectCorpus = vi.fn().mockRejectedValueOnce(new Error('corpus offline'));
    const w = world();
    w.deps.seen.add([resolvedKey('dup-resolved')]);
    w.push(
      sms(TRANSACTION_SAMPLES.cibCardPurchaseEn, 'rec', { source: 'android_backfill' }),
      sms(IGNORED_SAMPLES.otpWithAmountEn, 'otp', { source: 'android_backfill' }),
      sms(IGNORED_SAMPLES.promoWalletAr, 'promo', { source: 'android_backfill' }),
      sms(UNSEEN, 'rev', { source: 'android_backfill' }),
      sms(TRANSACTION_SAMPLES.qnbCardPurchaseEn, 'dup-resolved', { source: 'android_backfill' }),
      { id: 'pers', userId: 'user-1', sender: '+201001234567', body: 'Sent EGP 50', timestamp: AT, source: 'android_backfill' },
    );

    // Must not fail transaction ingestion even when collectCorpus rejects.
    const result = await ingestPendingSms({ ...w.deps, collectCorpus });
    expect(result).toMatchObject({ imported: 1, review: 1, ignored: 3, duplicates: 1 });
    expect(collectCorpus).toHaveBeenCalledTimes(1);
    const collected = collectCorpus.mock.calls[0][0] as Array<{ sender: string; triage_kind: string; source: string }>;
    expect(collected.map((c) => [c.sender, c.triage_kind, c.source])).toEqual(
      expect.arrayContaining([
        ['CIB', 'record', 'android_backfill'],
        [IGNORED_SAMPLES.otpWithAmountEn.sender, 'ignore', 'android_backfill'],
        [IGNORED_SAMPLES.promoWalletAr.sender, 'ignore', 'android_backfill'],
        ['NILEVERA', 'review', 'android_backfill'],
        [TRANSACTION_SAMPLES.qnbCardPurchaseEn.sender, 'record', 'android_backfill'],
      ]),
    );
    expect(collected.some((c) => c.sender === '+201001234567')).toBe(false);
  });
});

const UNSEEN: SmsSample = {
  name: 'unseen bank',
  sender: 'NILEVERA',
  body: 'Nilevera: your standing order of EGP 2,500.00 to MAADI HEIGHTS COMPOUND went out from a/c *1198 today.',
};
const FOREIGN: SmsSample = {
  name: 'foreign',
  sender: 'CIB',
  body: 'Your CIB credit card ending with 1234 was charged for USD 9.99 at SPOTIFY on 12/11/2026',
};

describe('ingestPendingSms: messages that need the owner', () => {
  it('lists them with prefilled fields and records nothing', async () => {
    const w = world();
    w.push(sms(UNSEEN, 'a'), sms(FOREIGN, 'b', { timestamp: AT + 60_000 }));
    expect(await ingestPendingSms(w.deps)).toMatchObject({ imported: 0, review: 2 });
    expect(w.deps.insert).not.toHaveBeenCalled();
    expect(w.queued()).toBe(0);
    const [foreign, unseen] = await w.listed();
    expect(unseen).toMatchObject({ id: 'a', body: UNSEEN.body, amount: 2500, currency: 'EGP', direction: 'Out' });
    expect(foreign).toMatchObject({ reason: 'foreign_currency', amount: null, originalAmount: 9.99, currency: 'USD' });
  });

  it('never lists the same message twice', async () => {
    const w = world();
    w.push(sms(UNSEEN, 'a'));
    await ingestPendingSms(w.deps);
    w.push(sms(UNSEEN, 'a'));
    expect(await ingestPendingSms(w.deps)).toMatchObject({ review: 0, duplicates: 1 });
    expect(await w.listed()).toHaveLength(1);
  });

  it('does not list a message the owner already resolved', async () => {
    const w = world();
    w.deps.seen.add([resolvedKey('a')]);
    w.push(sms(UNSEEN, 'a'));
    expect(await ingestPendingSms(w.deps)).toMatchObject({ review: 0, duplicates: 1 });
  });

  it('does not list a message that already has its row', async () => {
    const first = world();
    first.push(sms(UNSEEN, 'a'));
    await ingestPendingSms(first.deps);
    const [item] = await first.listed();
    const again = world({ existing: [{ amount: 2500, date: '2026-11-12', processing_notes: item.key }] });
    again.push(sms(UNSEEN, 'a'));
    expect(await ingestPendingSms(again.deps)).toMatchObject({ review: 0, duplicates: 1 });
    expect(await again.listed()).toEqual([]);
  });

  it('keeps the message queued when the list cannot be saved', async () => {
    const w = world();
    w.storage.set.mockRejectedValueOnce(new Error('secure store write failed'));
    w.push(sms(UNSEEN, 'a'));
    await expect(ingestPendingSms(w.deps)).rejects.toThrow('secure store');
    expect(w.queued()).toBe(1);
    expect(await ingestPendingSms(w.deps)).toMatchObject({ review: 1 });
  });
});
