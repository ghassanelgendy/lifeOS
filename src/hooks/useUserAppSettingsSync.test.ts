import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useUserAppSettingsSync } from './useUserAppSettingsSync';
import { useUIStore } from '../stores/useUIStore';

const remote = vi.hoisted(() => ({ settings: {} as Record<string, unknown>, upsert: vi.fn() }));
vi.mock('./useAuth', () => ({ useAuth: () => ({ user: { app_metadata: { provider: 'email' } } }) }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { settings: remote.settings }, error: null }) }) }),
      upsert: remote.upsert,
    }),
  },
}));

const loaded = () => waitFor(() => expect(useUIStore.getState().isRemoteUiSettingsReady).toBe(true));

describe('category overrides across loads and accounts', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useUIStore.setState({ appCategoryOverrides: { 'name:mine': 'Social' }, isRemoteUiSettingsReady: false });
  });

  it('keeps local choices when the saved settings have none or others', async () => {
    remote.settings = { appCategoryOverrides: { 'name:theirs': 'Food' } };
    renderHook(() => useUserAppSettingsSync('user-a'));
    await loaded();
    expect(useUIStore.getState().appCategoryOverrides).toEqual({ 'name:mine': 'Social', 'name:theirs': 'Food' });
  });

  it("does not carry one account's choices into another", async () => {
    remote.settings = { appCategoryOverrides: {} };
    const first = renderHook(() => useUserAppSettingsSync('user-a'));
    await loaded();
    first.unmount();
    useUIStore.setState({ isRemoteUiSettingsReady: false });
    renderHook(() => useUserAppSettingsSync('user-b'));
    await loaded();
    expect(useUIStore.getState().appCategoryOverrides).toEqual({});
    expect(remote.upsert).not.toHaveBeenCalled();
  });
});
