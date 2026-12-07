import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { routeForExtra, type NotificationExtra } from '../lib/androidNotifications';

/** Opens the screen a tapped reminder belongs to, inside the running app. */
export function useOpenReminderTap() {
  const navigate = useNavigate();
  return useCallback(
    (extra: NotificationExtra) => {
      const route = routeForExtra(extra);
      if (route.startsWith('/quran') && window.location.pathname === '/quran') {
        // The open reader only re-reads its target from this event.
        window.dispatchEvent(
          new CustomEvent('lifeos:openQuran', {
            detail: { page: extra.quranPage, surah: extra.quranSurah, mode: extra.quranMode, tab: 'reader' },
          }),
        );
        return;
      }
      navigate(route);
    },
    [navigate],
  );
}
