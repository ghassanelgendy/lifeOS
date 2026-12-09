import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureConsent } from '../../lib/consent';
import { ConsentHost } from './ConsentHost';

vi.mock('../../lib/androidAuth', () => ({ isAndroidNative: () => true }));
vi.mock('../../lib/smsModel/sharing', () => ({ enableSharingByDefault: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

function ask() {
  let result!: Promise<boolean>;
  act(() => {
    result = ensureConsent('sms');
  });
  return result;
}

describe('ConsentHost', () => {
  beforeEach(() => window.localStorage.clear());

  it('refuses when no screen is mounted to ask on', async () => {
    await expect(ensureConsent('sms')).resolves.toBe(false);
  });

  it('grants only on "I agree" and remembers it', async () => {
    render(<ConsentHost />);
    const result = ask();
    expect(screen.getByRole('dialog')).toHaveTextContent('What is uploaded');
    fireEvent.click(screen.getByRole('button', { name: 'I agree' }));
    await expect(result).resolves.toBe(true);
    await expect(ask()).resolves.toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks again after "Not now"', async () => {
    render(<ConsentHost />);
    const result = ask();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    await expect(result).resolves.toBe(false);
    void ask();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
