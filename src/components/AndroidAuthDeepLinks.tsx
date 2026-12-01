import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { supabase } from '../lib/supabase';
import { handleAuthDeepLink, isAndroidNative } from '../lib/androidAuth';
import { isDesktopApp } from '../lib/platform';
import { listenForDeepLinks } from '../lib/desktop';

/**
 * Android and desktop: Google OAuth comes back as `lifeos://auth/callback…` (see src/lib/androidAuth.ts).
 * Listens for the deep link (and the cold-start launch URL) and turns it into a session.
 */
export function AndroidAuthDeepLinks() {
  const navigate = useNavigate();
  useEffect(() => {
    const desktop = isDesktopApp();
    if (!desktop && !isAndroidNative()) return;
    let cancelled = false;
    const onUrl = (url: string) => {
      void handleAuthDeepLink(supabase, url).then((result) => {
        if (!result || cancelled) return;
        if (result.ok) {
          navigate('/dashboard', { replace: true });
        } else {
          console.error('Google sign-in callback failed:', result.message);
          navigate('/login', { replace: true });
        }
      });
    };
    let remove: Promise<() => unknown>;
    if (desktop) {
      remove = listenForDeepLinks(onUrl);
    } else {
      remove = CapacitorApp.addListener('appUrlOpen', (event) => onUrl(event.url)).then((l) => () => l.remove());
      void CapacitorApp.getLaunchUrl()
        .then((launch) => { if (launch?.url) onUrl(launch.url); })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      void remove.then((stop) => stop()).catch((err) => console.error('Deep link listener failed:', err));
    };
  }, [navigate]);
  return null;
}
