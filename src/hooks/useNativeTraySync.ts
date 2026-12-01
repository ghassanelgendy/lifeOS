import { useEffect } from 'react';
import { useUIStore } from '../stores/useUIStore';

/**
 * Shows or hides the desktop tray icon to match the Settings toggle. The shell starts with the icon
 * visible and the command is safe to repeat, so the saved choice is also applied on startup.
 */
export function useNativeTraySync() {
  const showSystemTray = useUIStore((s) => s.showSystemTray);

  useEffect(() => {
    const invoke = (window as any).__TAURI__?.core?.invoke;
    if (typeof invoke !== 'function') return;
    invoke('set_tray_visible', { visible: showSystemTray }).catch((err: unknown) => {
      console.error('[NativeTraySync] Failed to sync tray visibility', err);
    });
  }, [showSystemTray]);
}
