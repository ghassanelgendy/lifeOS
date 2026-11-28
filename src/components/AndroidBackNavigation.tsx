import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { useAuth } from '../hooks/useAuth';
import { useUIStore } from '../stores/useUIStore';
import { decideBack, startDestination } from '../lib/androidBack';
import { topBackLayer } from '../lib/backStack';
import { isAndroidNative } from '../lib/androidAuth';

function AndroidBackHandler() {
  const { user, loading } = useAuth();
  const defaultTab = useUIStore((s) => s.defaultTab);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const startPath = loading ? null : startDestination(Boolean(user), defaultTab);

  // What the listener needs at the time of the press.
  const latest = useRef({ pathname, startPath, navigate });
  useEffect(() => {
    latest.current = { pathname, startPath, navigate };
  });

  useEffect(() => {
    // The app keeps handling back even where it only leaves the app: left to itself, Android 14+
    // destroys the activity unless it was started from the home screen (not so from the installer,
    // a notification or a link). minimizeApp() always keeps it alive.
    const listener = CapacitorApp.addListener('backButton', () => {
      const { pathname, startPath, navigate } = latest.current;
      const top = topBackLayer();
      const action = decideBack({
        layer: top,
        pathname,
        startPath,
        historyIndex: window.history.state?.idx ?? 0,
      });
      if (action === 'close-layer') top?.close();
      else if (action === 'pop') navigate(-1);
      else if (action === 'go-start') navigate(startPath ?? '/', { replace: true });
      else void CapacitorApp.minimizeApp();
    });
    return () => {
      void listener.then((l) => l.remove());
    };
  }, []);

  return null;
}

/** Android APK only (renders nothing elsewhere). Must be inside the Router. */
export function AndroidBackNavigation() {
  return isAndroidNative() ? <AndroidBackHandler /> : null;
}
