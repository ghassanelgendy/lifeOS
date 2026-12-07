import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { getPersistedUiSlice, mergeOverrideMaps, useUIStore } from '../stores/useUIStore';
import { parsePersistedUiFromRemote } from '../lib/userAppSettings';
import { useAuth } from './useAuth';
import { applyingRemoteUi, applyRemoteUiPatch } from '../lib/applyRemoteUi';
import { setSettingsDirty, settingsDirty } from '../lib/settingsDirty';

const DEBOUNCE_MS = 1200;
const FLUSH_SETTINGS = 'lifeos:flushSettings';
const OVERRIDES_OWNER_KEY = 'lifeos_category_overrides_owner';

/**
 * Category choices are merged with the server's on load, so another account's choices left on this
 * device must be dropped first. Done at sign-in, not sign-out: clearing while the departing account
 * is still being synced could save the empty map over its settings.
 */
function dropOtherAccountsOverrides(userId: string) {
  const owner = window.localStorage.getItem(OVERRIDES_OWNER_KEY);
  if (owner && owner !== userId) useUIStore.setState({ appCategoryOverrides: {} });
  window.localStorage.setItem(OVERRIDES_OWNER_KEY, userId);
}

/**
 * When signed in: load `user_app_settings` into the UI store, then debounce-save changes.
 * Waits for the initial fetch before writing, so a stale localStorage theme does not overwrite the server.
 */
export function useUserAppSettingsSync(userId: string | null | undefined) {
  const { user } = useAuth();
  const loadDoneRef = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingJson = useRef<string | null>(null);
  const lastFlushedJson = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) {
      loadDoneRef.current = false;
      useUIStore.getState().setRemoteUiSettingsReady(false);
      return;
    }

    let cancelled = false;
    loadDoneRef.current = false;
    if (user?.app_metadata?.provider !== 'offline') dropOtherAccountsOverrides(userId);

    const finishLoad = () => {
      if (cancelled) return;
      // With an unsaved change the server copy is not what the store holds.
      lastFlushedJson.current = settingsDirty(userId) ? null : JSON.stringify(getPersistedUiSlice(useUIStore.getState()));
      loadDoneRef.current = true;
      useUIStore.getState().setRemoteUiSettingsReady(true);
    };

    const isOfflineSession =
      user?.app_metadata?.provider === 'offline' ||
      (typeof navigator !== 'undefined' && !navigator.onLine);

    if (isOfflineSession) {
      // Offline mode shouldn't block on Supabase before showing first-run setup.
      if (useUIStore.getState().hasCompletedTour && !useUIStore.getState().hasCompletedOnboarding) {
        useUIStore.getState().setOnboardingCompleted(true);
      }
      finishLoad();
      return () => {
        cancelled = true;
      };
    }

    useUIStore.getState().setRemoteUiSettingsReady(false);

    // A change made here never reached the server: this device is newer, so send instead of load.
    if (settingsDirty(userId)) {
      loadDoneRef.current = true;
      lastFlushedJson.current = null;
      useUIStore.getState().setRemoteUiSettingsReady(true);
      window.dispatchEvent(new Event(FLUSH_SETTINGS));
      return;
    }

    (async () => {
      const { data, error } = await supabase
        .from('user_app_settings')
        .select('settings')
        .eq('user_id', userId)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        finishLoad();
        return;
      }

      const raw = data?.settings;
      if (raw == null || (typeof raw === 'object' && raw !== null && Object.keys(raw as object).length === 0)) {
        if (useUIStore.getState().hasCompletedTour && !useUIStore.getState().hasCompletedOnboarding) {
          useUIStore.getState().setOnboardingCompleted(true);
        }
        finishLoad();
        return;
      }

      const patch = parsePersistedUiFromRemote(raw);
      if (!patch || Object.keys(patch).length === 0) {
        finishLoad();
        return;
      }

      // Completed tour / onboarding is sticky: a stale remote `false` must not re-trigger it.
      if (useUIStore.getState().hasCompletedTour) {
        patch.hasCompletedTour = true;
      }
      if (useUIStore.getState().hasCompletedOnboarding) {
        patch.hasCompletedOnboarding = true;
      }
      if (patch.appCategoryOverrides) {
        patch.appCategoryOverrides = mergeOverrideMaps(
          useUIStore.getState().appCategoryOverrides,
          patch.appCategoryOverrides,
        );
      }

      applyRemoteUiPatch(patch);
      finishLoad();
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, user?.app_metadata?.provider]);

  useEffect(() => {
    if (!userId) return;

    const flush = async () => {
      const json = pendingJson.current;
      pendingJson.current = null;
      if (!json || json === lastFlushedJson.current) {
        if (json) setSettingsDirty(userId, false);
        return;
      }

      const parsed = JSON.parse(json) as Record<string, unknown>;
      const { error } = await supabase.from('user_app_settings').upsert(
        {
          user_id: userId,
          settings: parsed,
        },
        { onConflict: 'user_id' }
      );

      if (!error) {
        lastFlushedJson.current = json;
        if (pendingJson.current === null) setSettingsDirty(userId, false);
      } else {
        // Kept for the next change or reconnect.
        pendingJson.current ??= json;
      }
    };

    const flushCurrent = () => {
      if (!loadDoneRef.current || !settingsDirty(userId)) return;
      pendingJson.current = JSON.stringify(getPersistedUiSlice(useUIStore.getState()));
      void flush();
    };
    window.addEventListener('online', flushCurrent);
    window.addEventListener(FLUSH_SETTINGS, flushCurrent);
    flushCurrent();

    const unsub = useUIStore.subscribe((state) => {
      if (!loadDoneRef.current || applyingRemoteUi()) return;

      const slice = getPersistedUiSlice(state);
      const json = JSON.stringify(slice);
      pendingJson.current = json;
      if (json !== lastFlushedJson.current) setSettingsDirty(userId, true);

      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveTimer.current = null;
        void flush();
      }, DEBOUNCE_MS);
    });

    return () => {
      window.removeEventListener('online', flushCurrent);
      window.removeEventListener(FLUSH_SETTINGS, flushCurrent);
      unsub();
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      void flush();
    };
  }, [userId]);
}
