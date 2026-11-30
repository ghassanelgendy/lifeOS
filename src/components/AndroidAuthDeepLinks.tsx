import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { supabase } from '../lib/supabase';
import { handleAuthDeepLink, isAndroidNative } from '../lib/androidAuth';

/**
 * Android only: Google OAuth comes back as `lifeos://auth/callback…` (see src/lib/androidAuth.ts).
 * Listens for the deep link (and the cold-start launch URL) and turns it into a session.
 */
export function AndroidAuthDeepLinks() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!isAndroidNative()) return;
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
    const listener = CapacitorApp.addListener('appUrlOpen', (event) => onUrl(event.url));
    void CapacitorApp.getLaunchUrl()
      .then((launch) => { if (launch?.url) onUrl(launch.url); })
      .catch(() => {});
    return () => {
      cancelled = true;
      void listener.then((l) => l.remove());
    };
  }, [navigate]);
  return null;
}
