import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AndroidSmsBackfill } from './AndroidSmsBackfill';

const backfillSms = vi.fn();
const runImport = vi.fn();

vi.mock('../../lib/consent', () => ({ ensureConsent: () => Promise.resolve(true) }));
vi.mock('../../lib/androidNativeSession', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/androidNativeSession')>()),
  LifeOSAndroidBridge: { backfillSms: (o: { days: number }) => backfillSms(o) },
}));
vi.mock('../../hooks/useAndroidSmsImport', () => ({ useRunSmsImport: () => runImport }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));

describe('AndroidSmsBackfill', () => {
  beforeEach(() => {
    window.localStorage.clear();
    backfillSms.mockReset().mockResolvedValue({ scanned: 10, queued: 3 });
    runImport.mockReset().mockResolvedValue({ imported: 2, duplicates: 1, ignored: 0, review: 0 });
  });

  it('reads nothing until the SMS permission is granted and the button is tapped', () => {
    render(<AndroidSmsBackfill hasSmsPermission={false} />);
    const button = screen.getByRole('button', { name: /Import last 60 days/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(backfillSms).not.toHaveBeenCalled();
  });

  it('imports once and stays done', async () => {
    const { unmount } = render(<AndroidSmsBackfill hasSmsPermission />);
    expect(backfillSms).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Import last 60 days/ }));
    expect(await screen.findByText('Added 2 transactions · 1 duplicate skipped.')).toBeTruthy();
    expect(backfillSms).toHaveBeenCalledWith({ days: 60 });
    unmount();

    render(<AndroidSmsBackfill hasSmsPermission />);
    const button = screen.getByRole('button', { name: /Last 60 days imported/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it('can be retried if the inbox could not be read', async () => {
    backfillSms.mockRejectedValue(new Error('denied'));
    render(<AndroidSmsBackfill hasSmsPermission />);
    fireEvent.click(screen.getByRole('button', { name: /Import last 60 days/ }));
    expect(await screen.findByText('Could not read the inbox: denied')).toBeTruthy();
    expect(runImport).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: /Import last 60 days/ }) as HTMLButtonElement).disabled).toBe(false);
  });
});
