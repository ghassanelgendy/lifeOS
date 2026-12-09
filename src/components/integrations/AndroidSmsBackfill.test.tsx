import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AndroidSmsBackfill } from './AndroidSmsBackfill';

const backfillSms = vi.fn();
const backfillSmsChunk = vi.fn();
const runImport = vi.fn();

vi.mock('../../lib/consent', () => ({ ensureConsent: () => Promise.resolve(true) }));
vi.mock('../../lib/androidNativeSession', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/androidNativeSession')>()),
  LifeOSAndroidBridge: {
    backfillSms: (o: { days: number }) => backfillSms(o),
    backfillSmsChunk: (o: unknown) => backfillSmsChunk(o),
  },
}));
vi.mock('../../hooks/useAndroidSmsImport', () => ({ useRunSmsImport: () => runImport }));
vi.mock('../../hooks/useAuth', () => ({ user: { id: 'user-1' }, useAuth: () => ({ user: { id: 'user-1' } }) }));

describe('AndroidSmsBackfill', () => {
  beforeEach(() => {
    window.localStorage.clear();
    backfillSms.mockReset().mockResolvedValue({ scanned: 10, queued: 3 });
    backfillSmsChunk.mockReset().mockResolvedValue({
      scanned: 10,
      candidates: 3,
      queued: 3,
      totalInRange: 10,
      nextCursorDate: 1000,
      nextCursorId: 1,
      hasMore: false,
    });
    runImport.mockReset().mockResolvedValue({ imported: 2, duplicates: 1, ignored: 0, review: 0 });
  });

  it('reads nothing until the SMS permission is granted and the button is tapped', () => {
    render(<AndroidSmsBackfill hasSmsPermission={false} />);
    const button = screen.getByRole('button', { name: /Import all bank SMS/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(backfillSmsChunk).not.toHaveBeenCalled();
    expect(backfillSms).not.toHaveBeenCalled();
  });

  it('defaults to All time, supports range selection, and allows re-running without a permanent lock', async () => {
    render(<AndroidSmsBackfill hasSmsPermission />);
    expect(screen.getByRole('radio', { name: 'All time' }).getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByRole('radio', { name: '60 days' }));
    fireEvent.click(screen.getByRole('button', { name: /Import last 60 days/ }));

    expect(await screen.findByText('Scanned 10 messages. Added 2 transactions · 1 duplicate skipped.')).toBeTruthy();
    expect(backfillSmsChunk).toHaveBeenCalledWith(
      expect.objectContaining({
        sinceMillis: expect.any(Number),
        cursorDate: 0,
        cursorId: 0,
        includeTotal: true,
      }),
    );
    expect((backfillSmsChunk.mock.calls[0][0] as { sinceMillis: number }).sinceMillis).toBeGreaterThan(0);

    // Button stays enabled so older or re-synced accounts can run another range (e.g. All time).
    fireEvent.click(screen.getByRole('radio', { name: 'All time' }));
    const allButton = screen.getByRole('button', { name: /Import all bank SMS/ }) as HTMLButtonElement;
    expect(allButton.disabled).toBe(false);
    fireEvent.click(allButton);
    await waitFor(() => expect(backfillSmsChunk).toHaveBeenCalledTimes(2));
    expect((backfillSmsChunk.mock.calls[1][0] as { sinceMillis: number }).sinceMillis).toBe(0);
  });

  it('processes multiple chunks with progress and aggregates totals', async () => {
    backfillSmsChunk
      .mockResolvedValueOnce({
        scanned: 500,
        candidates: 120,
        queued: 120,
        totalInRange: 800,
        nextCursorDate: 5000,
        nextCursorId: 50,
        hasMore: true,
      })
      .mockResolvedValueOnce({
        scanned: 300,
        candidates: 40,
        queued: 40,
        nextCursorDate: 1000,
        nextCursorId: 10,
        hasMore: false,
      });
    runImport
      .mockResolvedValueOnce({ imported: 5, duplicates: 2, ignored: 10, review: 1 })
      .mockResolvedValueOnce({ imported: 3, duplicates: 1, ignored: 5, review: 0 });

    render(<AndroidSmsBackfill hasSmsPermission />);
    fireEvent.click(screen.getByRole('button', { name: /Import all bank SMS/ }));

    expect(
      await screen.findByText('Scanned 800 messages. Added 8 transactions · 3 duplicates skipped · 1 message to review.'),
    ).toBeTruthy();
    expect(backfillSmsChunk).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ sinceMillis: 0, cursorDate: 5000, cursorId: 50, includeTotal: false }),
    );
  });

  it('can stop a multi-chunk sync mid-way', async () => {
    let resolveFirstChunk!: (value: unknown) => void;
    backfillSmsChunk.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirstChunk = resolve;
        }),
    );

    render(<AndroidSmsBackfill hasSmsPermission />);
    fireEvent.click(screen.getByRole('button', { name: /Import all bank SMS/ }));

    const stopButton = await screen.findByRole('button', { name: 'Stop' });
    fireEvent.click(stopButton);

    resolveFirstChunk({
      scanned: 500,
      candidates: 20,
      queued: 20,
      totalInRange: 1500,
      nextCursorDate: 5000,
      nextCursorId: 50,
      hasMore: true,
    });

    expect(
      await screen.findByText('Stopped after scanning 500 messages. Added 2 transactions · 1 duplicate skipped.'),
    ).toBeTruthy();
    expect(backfillSmsChunk).toHaveBeenCalledTimes(1);
  });

  it('falls back to legacy backfillSms when backfillSmsChunk is unimplemented on older APKs', async () => {
    backfillSmsChunk.mockRejectedValueOnce(new Error('not implemented'));
    render(<AndroidSmsBackfill hasSmsPermission />);
    fireEvent.click(screen.getByRole('radio', { name: '6 months' }));
    fireEvent.click(screen.getByRole('button', { name: /Import last 6 months/ }));

    expect(await screen.findByText('Added 2 transactions · 1 duplicate skipped.')).toBeTruthy();
    expect(backfillSms).toHaveBeenCalledWith({ days: 180 });
  });

  it('can be retried if the inbox could not be read', async () => {
    backfillSmsChunk.mockRejectedValue(new Error('denied'));
    render(<AndroidSmsBackfill hasSmsPermission />);
    fireEvent.click(screen.getByRole('button', { name: /Import all bank SMS/ }));
    expect(await screen.findByText('Could not read the inbox: denied')).toBeTruthy();
    expect(runImport).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: /Import all bank SMS/ }) as HTMLButtonElement).disabled).toBe(false);
  });
});
