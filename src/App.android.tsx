import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { Keyboard } from '@capacitor/keyboard';
import { Capacitor } from '@capacitor/core';
import { Analytics } from '@vercel/analytics/react';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { useQuery } from '@tanstack/react-query';

import { useUIStore } from './stores/useUIStore';
import { useEffectiveTheme } from './lib/theme';
import { queryClient } from './lib/queryClient';
import { seedDatabase } from './db/seed';
import { supabase } from './lib/supabase';
import { processOfflineQueue, isOnline, addToOfflineQueue } from './lib/offlineSync';
import { checkAndApplyUpdates } from './lib/otaUpdater';
import {
  LifeOSAndroidBridge,
  triggerHaptics,
  initializeNativeApp,
  syncAllLocalNotifications,
  setupNotificationActionListeners,
  registerNotificationActionTypes,
  syncAndroidNativeBridge,
} from './lib/nativeBridge';
import { isAndroidNative, handleAuthDeepLink } from './lib/androidAuth';
import { parseAndroidShortcutUrl, type ShortcutAction } from './lib/androidShortcuts';
import { syncAndroidSystemBars } from './lib/androidSystemBars';
import { DEMO_MODE } from './lib/demo/demoMode';
import { installAxisLock, installHorizontalStripTagging } from './lib/axisLock';
import { installM3Ripple } from './lib/m3Ripple';

import { useTasks } from './hooks/useTasks';
import { useHabits, useTodayHabitLogs, useHabitAverages } from './hooks/useHabits';
import { useCalendarEvents } from './hooks/useCalendar';
import { useTransactionsRealtime } from './hooks/useFinance';
import { useAzkarRealtime } from './hooks/useAzkar';
import { usePushNotifications } from './hooks/usePushNotifications';
import { useUserAppSettingsSync } from './hooks/useUserAppSettingsSync';
import { useDailyPointsSync } from './hooks/usePoints';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';

import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FaviconSync } from './components/FaviconSync';
import { LifeLoader } from './components/LifeLoader';
import { MfaGate } from './components/auth/MfaGate';

import Dashboard from './routes/Dashboard';
import Tasks from './routes/Tasks';
import WeeklyPlanner from './routes/WeeklyPlanner';
import Focus from './routes/Focus';
import Health from './routes/Health.platform';
import CalendarPage from './routes/Calendar';
import Notes from './routes/Notes';
import Finance from './routes/Finance';
import Habits from './routes/Habits';
import Screentime from './routes/Screentime';
import Sleep from './routes/Sleep';
import AnalyticsPage from './routes/Analytics';
import SettingsPage from './routes/Settings';
import Points from './routes/Points';
import Wiki from './routes/Wiki';
import Login from './routes/Login';
import Signup from './routes/Signup';
import ForgotPassword from './routes/ForgotPassword';
import ResetPassword from './routes/ResetPassword';
import Chat from './routes/Chat';
import QuranRoute from './routes/Quran';
import Azkar from './routes/Azkar';
import Qadaa from './routes/Qadaa';
import './App.css';

// Smooth horizontal-vs-vertical gesture locking + native Material 3 coordinate touch ripples
installAxisLock();
installM3Ripple();
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installHorizontalStripTagging, { once: true });
  } else {
    installHorizontalStripTagging();
  }
}

const persister = createSyncStoragePersister({
  storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  key: 'lifeos_query_cache',
  throttleTime: 1000,
});
const PERSIST_MAX_AGE = 1000 * 60 * 60 * 24 * 7; // 7 days

// Wire up notification quick-action listeners & action types as early as possible
setupNotificationActionListeners(supabase, queryClient);
void registerNotificationActionTypes();

function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LifeLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <MfaGate><Outlet /></MfaGate>;
}

function RequireGuest({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LifeLoader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

// Capture cold-start launch shortcut URL once so PublicHome navigates directly to the
// shortcut target instead of racing to /dashboard and clobbering the shortcut.
let coldStartShortcutConsumed = false;
const launchUrlPromise: Promise<string | null> =
  typeof window !== 'undefined' && isAndroidNative()
    ? CapacitorApp.getLaunchUrl()
        .then((res) => res?.url ?? null)
        .catch(() => null)
    : Promise.resolve(null);

function applyShortcutSideEffects(action: ShortcutAction) {
  if (action.quranPosition) {
    const { page, surah, tab } = action.quranPosition;
    if (page) localStorage.setItem('quran_active_page_v1', page.toString());
    if (tab || surah) {
      try {
        const prev = JSON.parse(localStorage.getItem('quran_last_position_v1') || '{}');
        localStorage.setItem(
          'quran_last_position_v1',
          JSON.stringify({
            ...prev,
            ...(tab && { activeTab: tab }),
            ...(surah && { selectedSurah: surah }),
          })
        );
      } catch {
        /* ignore */
      }
    }
  }
  if (action.addTransaction) {
    const tx = action.addTransaction;
    const date = new Date().toISOString().split('T')[0];
    const time = new Date().toTimeString().split(' ')[0];
    addToOfflineQueue({
      entity: 'transactions',
      op: 'create',
      payload: {
        type: tx.type,
        category: tx.category,
        amount: tx.amount,
        description: tx.description,
        date,
        time,
        direction: tx.direction,
        is_recurring: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    });
    void triggerHaptics('success');
    void queryClient.invalidateQueries({ queryKey: ['transactions'] });
  }
}

function PublicHome() {
  const { user, loading } = useAuth();
  const defaultTab = useUIStore((s) => s.defaultTab);
  const [launchChecked, setLaunchChecked] = useState(coldStartShortcutConsumed);
  const [launchAction, setLaunchAction] = useState<ShortcutAction | null>(null);

  useEffect(() => {
    if (coldStartShortcutConsumed) {
      setLaunchChecked(true);
      return;
    }
    let active = true;
    void launchUrlPromise.then((url) => {
      if (!active) return;
      coldStartShortcutConsumed = true;
      if (url) {
        const parsed = parseAndroidShortcutUrl(url);
        if (parsed) {
          applyShortcutSideEffects(parsed);
          setLaunchAction(parsed);
        }
      }
      setLaunchChecked(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (loading || !launchChecked) return <LifeLoader />;
  if (!user) return <Navigate to="/login" replace />;

  if (launchAction) {
    return <Navigate to={launchAction.to} state={launchAction.state} replace />;
  }

  const dest = defaultTab && defaultTab !== 'dashboard' ? `/${defaultTab}` : '/dashboard';
  return <Navigate to={dest} replace />;
}

function UserAppSettingsBridge() {
  const { user } = useAuth();
  useUserAppSettingsSync(user?.id);
  return null;
}

function ThemeSync() {
  const effectiveTheme = useEffectiveTheme();
  const accentTheme = useUIStore((s) => s.accentTheme);

  useEffect(() => {
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(effectiveTheme);
    document.documentElement.setAttribute('data-accent', accentTheme);
    document.documentElement.style.colorScheme = effectiveTheme;

    // Match Material 3 surface color for theme-color meta
    const surfaceColor = effectiveTheme === 'dark' ? '#111318' : '#f9f9ff';
    const metaList = document.querySelectorAll('meta[name="theme-color"]');
    if (metaList.length > 0) {
      metaList.forEach((m) => m.setAttribute('content', surfaceColor));
    } else {
      const m = document.createElement('meta');
      m.name = 'theme-color';
      m.content = surfaceColor;
      document.head.appendChild(m);
    }

    // Sync Android edge-to-edge system bar icon colors
    void syncAndroidSystemBars(effectiveTheme);
  }, [effectiveTheme, accentTheme]);

  return null;
}

/**
 * Handles Android OAuth callbacks (`lifeos://auth/callback`), app shortcut deep links
 * (`lifeos://tasks`, `lifeos://braindump`, `lifeos://quran`, `lifeos://add-transaction`),
 * and native Android back / predictive back navigation.
 */
function AndroidNativeRouterBridge() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationPathRef = useRef(location.pathname);
  locationPathRef.current = location.pathname;

  // Deep links (OAuth + shortcuts)
  useEffect(() => {
    if (!isAndroidNative()) return;
    let cancelled = false;

    const handleUrl = (url: string, isWarmEvent: boolean) => {
      // 1. Check Supabase OAuth callback first
      void handleAuthDeepLink(supabase, url).then((result) => {
        if (cancelled) return;
        if (result) {
          if (result.ok) {
            void triggerHaptics('success');
            navigate('/dashboard', { replace: true });
          } else {
            console.error('Google sign-in callback failed:', result.message);
            navigate('/login', { replace: true });
          }
          return;
        }

        // 2. Home-screen shortcuts & notification deep links
        const action = parseAndroidShortcutUrl(url);
        if (!action) return;

        applyShortcutSideEffects(action);
        void triggerHaptics('light');

        const targetPath = action.to.split('?')[0];
        const alreadyOnTarget = locationPathRef.current === targetPath;

        if (isWarmEvent && action.warmEvent && (alreadyOnTarget || action.warmEvent.name === 'lifeos:openBrainDump')) {
          // If already on the route (or opening global Brain Dump overlay), fire event directly
          window.dispatchEvent(new CustomEvent(action.warmEvent.name, { detail: action.warmEvent.detail }));
          return;
        }

        navigate(action.to, { state: action.state });
        if (action.warmEvent) {
          // Dispatch again shortly after mount in case the route was already mounted
          const ev = action.warmEvent;
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent(ev.name, { detail: ev.detail }));
          }, 120);
        }
      });
    };

    const listener = CapacitorApp.addListener('appUrlOpen', (event) => handleUrl(event.url, true));
    // Also handle cold-start OAuth callback URLs (non-auth shortcuts are handled by PublicHome
    // without racing /dashboard, or handled here if the app booted on a non-'/' path).
    void launchUrlPromise.then((url) => {
      if (!url || cancelled) return;
      if (parseAndroidShortcutUrl(url) && locationPathRef.current === '/') {
        // PublicHome handles cold-start shortcuts directly to avoid a /dashboard flash/override
        return;
      }
      handleUrl(url, false);
    });

    return () => {
      cancelled = true;
      void listener.then((l) => l.remove());
    };
  }, [navigate]);

  // Native Android back button & gesture handler
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      // 1. Close mobile drawer if open
      const ui = useUIStore.getState();
      if (ui.isMobileSidebarOpen) {
        void triggerHaptics('light');
        ui.setMobileSidebarOpen(false);
        return;
      }

      // 2. Dismiss topmost modal / sheet / dialog via Escape
      const openModal = document.querySelector('[data-lifeos-modal], [role="dialog"]');
      if (openModal) {
        void triggerHaptics('light');
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return;
      }

      // 3. Navigate back if not at root dashboard/login
      const path = locationPathRef.current;
      const isRoot = path === '/dashboard' || path === '/' || path === '/login';
      if (!isRoot && canGoBack) {
        void triggerHaptics('light');
        navigate(-1);
        return;
      }
      if (!isRoot) {
        void triggerHaptics('light');
        navigate('/dashboard', { replace: true });
        return;
      }

      // 4. On root destination, minimize cleanly to Android home screen
      void CapacitorApp.minimizeApp();
    });

    return () => {
      void listener.then((l) => l.remove());
    };
  }, [navigate]);

  return null;
}

function AppInner() {
  const { user } = useAuth();
  const { data: tasks } = useTasks();
  const { data: habits } = useHabits();
  const { data: events } = useCalendarEvents();
  useTransactionsRealtime();
  useAzkarRealtime();
  useDailyPointsSync();
  const { isEnabled: isPushEnabled } = usePushNotifications();

  const lat = useUIStore((s) => s.prayerLatitude);
  const lng = useUIStore((s) => s.prayerLongitude);

  const { data: prayerSettings } = useQuery({
    queryKey: ['local-push-prayer-settings', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prayer_notification_settings')
        .select('*, prayer_habit:prayer_habits(*)')
        .eq('user_id', user!.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && !DEMO_MODE,
  });

  const { data: todayHabitLogs = [] } = useTodayHabitLogs();
  const { data: habitAverages = {} } = useHabitAverages();

  const todayStr = new Date().toLocaleDateString('en-CA');
  const { data: todayPrayerLogs = [] } = useQuery({
    queryKey: ['today-prayer-logs-for-notifs', user?.id, todayStr],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prayer_logs')
        .select('*')
        .eq('user_id', user!.id)
        .eq('date', todayStr);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && !DEMO_MODE,
  });

  const [quranSyncTrigger, setQuranSyncTrigger] = useState(0);

  useEffect(() => {
    const handleQuranPlanChange = () => setQuranSyncTrigger((prev) => prev + 1);
    window.addEventListener('quran_plan_updated', handleQuranPlanChange);
    window.addEventListener('storage', handleQuranPlanChange);
    return () => {
      window.removeEventListener('quran_plan_updated', handleQuranPlanChange);
      window.removeEventListener('storage', handleQuranPlanChange);
    };
  }, []);

  useEffect(() => {
    if (!user?.id || DEMO_MODE) return;
    const userId = user.id;
    let lastAutoSyncMs = 0;

    const configureAndMaybeSync = async () => {
      await syncAndroidNativeBridge(userId);
      const now = Date.now();
      if (now - lastAutoSyncMs < 15 * 60_000) return;
      try {
        const status = await LifeOSAndroidBridge.getAutomationStatus();
        if (status?.hasUsageStatsPermission) {
          lastAutoSyncMs = now;
          const res = await LifeOSAndroidBridge.triggerScreenTimeSyncNow({ force: false });
          if (res?.appsUploaded && res.appsUploaded > 0) {
            void queryClient.invalidateQueries({ queryKey: ['screentime'] });
          }
        }
      } catch {
        /* non-fatal */
      }
    };

    void configureAndMaybeSync();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void configureAndMaybeSync();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user?.id]);

  // Keep native Android local notifications in sync with tasks, habits, events & prayers
  useEffect(() => {
    if (DEMO_MODE || !tasks || !habits || !events) return;
    const timer = setTimeout(() => {
      void syncAllLocalNotifications(
        tasks,
        habits,
        events,
        prayerSettings ?? [],
        lat,
        lng,
        todayHabitLogs,
        todayPrayerLogs,
        habitAverages
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [
    tasks,
    habits,
    events,
    prayerSettings,
    lat,
    lng,
    todayHabitLogs,
    todayPrayerLogs,
    isPushEnabled,
    habitAverages,
    quranSyncTrigger,
  ]);

  // Native startup + keyboard height CSS variable
  useEffect(() => {
    if (!DEMO_MODE && isOnline()) seedDatabase();
    void initializeNativeApp();
    if (!DEMO_MODE) void checkAndApplyUpdates();

    let showListener: Promise<{ remove: () => Promise<void> }> | undefined;
    let hideListener: Promise<{ remove: () => Promise<void> }> | undefined;
    let baselineHeight = typeof window !== 'undefined' ? window.innerHeight : 0;

    if (Capacitor.isNativePlatform()) {
      try {
        showListener = Keyboard.addListener('keyboardDidShow', (info) => {
          document.documentElement.setAttribute('data-keyboard-open', 'true');
          // AndroidManifest uses adjustResize + viewport interactive-widget=resizes-content,
          // so WebView's layout viewport (window.innerHeight / 100%) ALREADY shrinks above the
          // keyboard. Adding --keyboard-height on top would double-offset every modal and leave
          // a huge blank gap while crushing modal buttons off-screen. Only set --keyboard-height
          // as a fallback if the viewport did NOT resize at all.
          requestAnimationFrame(() => {
            const currentHeight = window.innerHeight;
            const viewportAlreadyShrank = baselineHeight > 0 && baselineHeight - currentHeight >= 60;
            if (viewportAlreadyShrank) {
              document.documentElement.style.setProperty('--keyboard-height', '0px');
            } else {
              const dpr = window.devicePixelRatio || 1;
              const cssKeyboardPx =
                info.keyboardHeight > currentHeight * 0.6
                  ? Math.round(info.keyboardHeight / dpr)
                  : Math.round(info.keyboardHeight);
              const clamped = Math.max(0, Math.min(cssKeyboardPx, Math.round(currentHeight * 0.55)));
              document.documentElement.style.setProperty('--keyboard-height', `${clamped}px`);
            }
          });
        });
        hideListener = Keyboard.addListener('keyboardDidHide', () => {
          document.documentElement.removeAttribute('data-keyboard-open');
          document.documentElement.style.setProperty('--keyboard-height', '0px');
          requestAnimationFrame(() => {
            if (window.innerHeight > baselineHeight) {
              baselineHeight = window.innerHeight;
            }
          });
        });
      } catch {
        /* ignore */
      }
    }

    return () => {
      document.documentElement.removeAttribute('data-keyboard-open');
      void showListener?.then((l) => l.remove());
      void hideListener?.then((l) => l.remove());
    };
  }, []);

  // Offline queue drain on reconnect / resume (no aggressive polling)
  useEffect(() => {
    if (DEMO_MODE) return;
    let syncInProgress = false;

    const handleOnline = async () => {
      if (syncInProgress) return;
      syncInProgress = true;
      try {
        const { processed } = await processOfflineQueue();
        if (processed > 0) {
          await queryClient.invalidateQueries();
        }
      } finally {
        syncInProgress = false;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isOnline()) {
        void handleOnline();
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    <>
      <UserAppSettingsBridge />
      <ThemeSync />
      <Analytics />
      <BrowserRouter>
        <FaviconSync />
        <AndroidNativeRouterBridge />
        <Routes>
          <Route path="/" element={<PublicHome />} />
          <Route path="/login" element={<RequireGuest><Login /></RequireGuest>} />
          <Route path="/signup" element={<RequireGuest><Signup /></RequireGuest>} />
          <Route path="/forgot-password" element={<RequireGuest><ForgotPassword /></RequireGuest>} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/wiki" element={<Wiki />} />
          <Route path="/wiki/:pageTitle" element={<Wiki />} />
          <Route path="*" element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="tasks" element={<Tasks />} />
              <Route path="quran" element={<QuranRoute />} />
              <Route path="azkar" element={<Azkar />} />
              <Route path="qadaa" element={<Qadaa />} />
              <Route path="weekly-planner" element={<WeeklyPlanner />} />
              <Route path="focus" element={<Focus />} />
              <Route path="health" element={<Health />} />
              <Route path="habits" element={<Habits />} />
              <Route path="points" element={<Points />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="notes" element={<Notes />} />
              <Route path="finance" element={<Finance />} />
              <Route path="screentime" element={<Screentime />} />
              <Route path="sleep" element={<Sleep />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="chat" element={<Chat />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </>
  );
}

function App() {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: PERSIST_MAX_AGE }}>
      <AuthProvider>
        <ErrorBoundary>
          <AppInner />
        </ErrorBoundary>
      </AuthProvider>
    </PersistQueryClientProvider>
  );
}

export default App;
