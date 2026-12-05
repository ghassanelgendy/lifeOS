import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { settingsDirty } from '../lib/settingsDirty';
import { useUIStore } from '../stores/useUIStore';
import { useUserAppSettingsSync } from './useUserAppSettingsSync';

const db = vi.hoisted(() => ({ fail: true, saved: [] as unknown[], loads: 0 }));
vi.mock('./useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', app_metadata: {} } }) }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => (db.loads++, { data: { settings: { skippedWorkoutDays: [] } }, error: null }) }) }),
      upsert: async (row: unknown) => {
        if (db.fail) return { error: { message: 'Failed to fetch' } };
        db.saved.push(row);
        return { error: null };
      },
    }),
  },
}));

describe('a settings save that fails', () => {
  beforeEach(() => { localStorage.clear(); db.fail = true; db.saved.length = 0; db.loads = 0; });
  afterEach(() => useUIStore.setState({ skippedWorkoutDays: [] }));

  it('stays marked, is sent again, and is not replaced by the server copy at the next start', async () => {
    const first = renderHook(() => useUserAppSettingsSync('u1'));
    await waitFor(() => expect(useUIStore.getState().isRemoteUiSettingsReady).toBe(true));
    act(() => useUIStore.getState().skipWorkoutDay('2026-03-09'));
    expect(settingsDirty('u1')).toBe(true);
    first.unmount();
    expect(settingsDirty('u1')).toBe(true);

    db.fail = false;
    db.loads = 0;
    const second = renderHook(() => useUserAppSettingsSync('u1'));
    await waitFor(() => expect(settingsDirty('u1')).toBe(false));
    expect(db.loads).toBe(0);
    expect(useUIStore.getState().skippedWorkoutDays).toEqual(['2026-03-09']);
    expect(db.saved).toHaveLength(1);
    second.unmount();
  });
});
