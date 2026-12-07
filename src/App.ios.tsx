import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useNavigate, type NavigateFunction } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { useUIStore } from './stores/useUIStore';
import { useEffectiveTheme } from './lib/theme';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { queryClient } from './lib/queryClient';
import { Keyboard } from '@capacitor/keyboard';
import { Capacitor } from '@capacitor/core';

import { seedDatabase } from './db/seed';
import { useQuery } from '@tanstack/react-query';
import { supabase } from './lib/supabase';
import { askAI, extractJSON } from './lib/ai';
import { processOfflineQueue, isOnline, addToOfflineQueue } from './lib/offlineSync';
import { checkAndApplyUpdates } from './lib/otaUpdater';
import { setupDeepLinkListener, triggerHaptics, initializeNativeApp, syncStatusBar, syncAllLocalNotifications, setupNotificationActionListeners, registerNotificationActionTypes, syncAndroidNativeBridge } from './lib/nativeBridge';
import { useTasks } from './hooks/useTasks';
import { useHabits, useTodayHabitLogs, useHabitAverages } from './hooks/useHabits';
import { useCalendarEvents } from './hooks/useCalendar';
import { useTransactionsRealtime } from './hooks/useFinance';
import { useAzkarRealtime } from './hooks/useAzkar';
import { useAndroidKeyboardInset } from './hooks/useAndroidKeyboardInset';
import { useAndroidSmsImport } from './hooks/useAndroidSmsImport';
import { useAndroidDynamicColor } from './hooks/useAndroidDynamicColor';
import { useAndroidHaptics } from './hooks/useHaptics';
import { isAndroidNative, parseAuthCallbackUrl } from './lib/androidAuth';
import { syncAndroidSystemBars } from './lib/androidSystemBars';
import { AndroidAuthDeepLinks } from './components/AndroidAuthDeepLinks';
import { AndroidBackNavigation } from './components/AndroidBackNavigation';
import { AndroidNotifications } from './components/AndroidNotifications';
import { AndroidOnboardingGate } from './components/AndroidOnboardingGate';
import { ConsentHost } from './components/legal/ConsentHost';
import Legal from './routes/Legal';
import PermissionsOnboarding from './routes/PermissionsOnboarding.platform';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';
import { usePushNotifications } from './hooks/usePushNotifications';
import { useUserAppSettingsSync } from './hooks/useUserAppSettingsSync';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FaviconSync } from './components/FaviconSync';
import { I18nSync } from './components/I18nSync';
import { LifeLoader } from './components/LifeLoader';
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
import Login from './routes/Login';
import Signup from './routes/Signup';
import ForgotPassword from './routes/ForgotPassword';
import ResetPassword from './routes/ResetPassword';
import { MfaGate } from './components/auth/MfaGate';
import Chat from './routes/Chat';
import QuranRoute from './routes/Quran';
import Azkar from './routes/Azkar';
import Qadaa from './routes/Qadaa';
import { useDailyPointsSync } from './hooks/usePoints';
import './App.css';
import { installIosToast } from './lib/iosToast';
import { installAxisLock, installHorizontalStripTagging } from './lib/axisLock';

installIosToast();
installAxisLock();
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

// The Android app also starts from this file. There <AndroidNotifications /> owns reminders and taps.
if (!isAndroidNative()) {
  // Wire up notification quick-action listeners as early as possible on app bundle load
  setupNotificationActionListeners(supabase, queryClient);
  // Register action types at module load so iOS shows action buttons even before full init
  void registerNotificationActionTypes();
}

function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LifeLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <MfaGate><AndroidOnboardingGate><Outlet /></AndroidOnboardingGate></MfaGate>;
}

function RequireGuest({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LifeLoader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function UserAppSettingsBridge() {
  const { user } = useAuth();
  useUserAppSettingsSync(user?.id);
  return null;
}

function ThemeSync() {
  const effectiveTheme = useEffectiveTheme();
  const accentTheme = useUIStore((s) => s.accentTheme);
  useAndroidDynamicColor(); // Android APK only: Material You wallpaper colours
  useAndroidHaptics(); // Android APK only: taps on toggles, completion and destructive controls

  useEffect(() => {
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(effectiveTheme);
    document.documentElement.setAttribute('data-accent', accentTheme);
    document.documentElement.style.colorScheme = effectiveTheme;

    // Set theme-color to seamlessly blend status bar with the iOS mobile header
    // Light header: #F9F9F9, Dark header: #1C1C1E
    const headerColor = effectiveTheme === 'dark' ? '#1C1C1E' : '#F9F9F9';
    const metaList = document.querySelectorAll('meta[name="theme-color"]');
    if (metaList.length > 0) {
      metaList.forEach((m) => m.setAttribute('content', headerColor));
    } else {
      const m = document.createElement('meta');
      m.name = 'theme-color';
      m.content = headerColor;
      document.head.appendChild(m);
    }

    // Status bar icons follow the app theme (Android has its own system bars API).
    if (isAndroidNative()) void syncAndroidSystemBars(effectiveTheme);
    else void syncStatusBar(effectiveTheme);
  }, [effectiveTheme, accentTheme]);

  return null;
}

function RouterNavigateBridge({ navigateRef }: { navigateRef: MutableRefObject<NavigateFunction | null> }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigateRef.current = navigate;
    return () => {
      navigateRef.current = null;
    };
  }, [navigate, navigateRef]);
  return null;
}

function AppInner() {
  const navigateRef = useRef<NavigateFunction | null>(null);
  const { user } = useAuth();
  useAndroidKeyboardInset(); // Android APK only
  useAndroidSmsImport(); // Android APK only: parse queued bank SMS on start and resume
  const { data: tasks } = useTasks();
  const { data: habits } = useHabits();
  const { data: events } = useCalendarEvents();
  useTransactionsRealtime(); // refetch transactions (and expenses) when table changes
  useAzkarRealtime(); // refetch azkar favorites/progress when changed from another device
  useDailyPointsSync(); // Run daily points sync worker in the background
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
    enabled: !!user?.id && !isAndroidNative(),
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
    enabled: !!user?.id && !isAndroidNative(),
  });

  const [quranSyncTrigger, setQuranSyncTrigger] = useState(0);

  useEffect(() => {
    const handleQuranPlanChange = () => {
      setQuranSyncTrigger((prev) => prev + 1);
    };
    window.addEventListener('quran_plan_updated', handleQuranPlanChange);
    window.addEventListener('storage', handleQuranPlanChange);
    return () => {
      window.removeEventListener('quran_plan_updated', handleQuranPlanChange);
      window.removeEventListener('storage', handleQuranPlanChange);
    };
  }, []);

  useEffect(() => {
    if (user?.id) {
      void syncAndroidNativeBridge(user.id);
    }
  }, [user?.id]);

  useEffect(() => {
    if (isAndroidNative() || !tasks || !habits || !events) return;
    // Debounce notification sync by 350ms to prevent rapid consecutive cancel/re-schedule cycles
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
    }, 350);

    return () => clearTimeout(timer);
  }, [tasks, habits, events, prayerSettings, lat, lng, todayHabitLogs, todayPrayerLogs, isPushEnabled, habitAverages, quranSyncTrigger]);

  useEffect(() => {
    if (isOnline()) seedDatabase();
    
    // Initialize native features (Keyboard, Badge, Splash Screen, Notification Permissions)
    void initializeNativeApp();
    
    // Check and apply OTA updates on app startup (native platforms only)
    void checkAndApplyUpdates();

    // Setup Deep Link URL Scheme listener (e.g., lifeos://add-transaction)
    setupDeepLinkListener((url) => {
      console.log('Deep link received:', url);
      try {
        const parsedUrl = new URL(url);

        // Android: <AndroidAuthDeepLinks /> turns sign-in callbacks into a session.
        if (isAndroidNative() && parseAuthCallbackUrl(url)) return;

        // Supabase OAuth deep link callback (e.g. lifeos://auth/callback#access_token=... or lifeos://login-callback?access_token=...)
        if (
          parsedUrl.host === 'auth' ||
          parsedUrl.host === 'login-callback' ||
          parsedUrl.pathname.includes('callback') ||
          parsedUrl.hash.includes('access_token') ||
          parsedUrl.search.includes('access_token')
        ) {
          const rawHash = parsedUrl.hash.startsWith('#') ? parsedUrl.hash.substring(1) : parsedUrl.hash;
          const hashParams = new URLSearchParams(rawHash);
          const searchParams = parsedUrl.searchParams;

          const accessToken = hashParams.get('access_token') || searchParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token') || searchParams.get('refresh_token');

          if (accessToken) {
            void supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken || '',
            }).then(() => {
              void triggerHaptics('success');
              if (navigateRef.current) navigateRef.current('/dashboard');
              else window.location.href = '/dashboard';
            }).catch((err) => {
              console.error('Failed to set Supabase session from deep link:', err);
            });
            return;
          }
        }

        const goInApp = (path: string) => {
          if (navigateRef.current) navigateRef.current(path);
          else window.location.href = path;
        };

        // Handlers for deep link paths
        if (parsedUrl.host === 'dashboard') {
          goInApp('/dashboard');
        } else if (parsedUrl.host === 'tasks') {
          const params = new URLSearchParams(parsedUrl.search);
          if (params.get('quick') === 'add' || params.get('action') === 'new') {
            goInApp('/tasks?quick=add');
          } else {
            goInApp('/tasks');
          }
        } else if (parsedUrl.host === 'calendar') {
          goInApp('/calendar');
        } else if (parsedUrl.host === 'finance') {
          const params = new URLSearchParams(parsedUrl.search);
          if (params.get('quick') === 'expense' || params.get('action') === 'new') {
            goInApp('/finance?quick=expense');
          } else {
            goInApp('/finance');
          }
        } else if (parsedUrl.host === 'quran') {
          const params = new URLSearchParams(parsedUrl.search);
          const page = params.get('page') ? Number(params.get('page')) : undefined;
          const surah = params.get('surah') ? Number(params.get('surah')) : undefined;
          const mode = params.get('mode') || undefined;
          const tab = params.get('tab') || (mode === 'khatmah' ? 'khatmah' : undefined);
          if (page) localStorage.setItem('quran_active_page_v1', page.toString());
          if (tab || surah) {
            try {
              const prev = JSON.parse(localStorage.getItem('quran_last_position_v1') || '{}');
              localStorage.setItem('quran_last_position_v1', JSON.stringify({
                ...prev,
                ...(tab && { activeTab: tab }),
                ...(surah && { selectedSurah: surah }),
              }));
            } catch {}
          }
          void triggerHaptics('light');
          window.dispatchEvent(new CustomEvent('lifeos:openQuran', { detail: { page, surah, mode, tab } }));
          if (window.location.pathname !== '/quran') {
            goInApp('/quran');
          }
        } else if (parsedUrl.host === 'braindump' || parsedUrl.host === 'brain-dump') {
          const params = new URLSearchParams(parsedUrl.search);
          const text = params.get('text') || params.get('q') || '';
          void triggerHaptics('medium');
          window.dispatchEvent(new CustomEvent('lifeos:openBrainDump', { detail: { text, autoAnalyze: true } }));
        } else if (parsedUrl.host === 'add-transaction') {
          const params = new URLSearchParams(parsedUrl.search);
          const amountStr = params.get('amount');
          const amount = amountStr ? parseFloat(amountStr) : 0;
          const category = (params.get('category') || 'other_expense') as any;
          const description = params.get('description') || 'Shortcut Transaction';
          const type = (params.get('type') || 'expense') as 'income' | 'expense';
          const direction = type === 'income' ? 'In' : 'Out';

          const date = new Date().toISOString().split('T')[0];
          const time = new Date().toTimeString().split(' ')[0];

          addToOfflineQueue({
            entity: 'transactions',
            op: 'create',
            payload: {
              type,
              category,
              amount,
              description,
              date,
              time,
              direction,
              is_recurring: false,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }
          });

          // Trigger native haptics success
          void triggerHaptics('success');

          // Invalidate React Query transactions cache so the new item shows immediately
          void queryClient.invalidateQueries({ queryKey: ['transactions'] });
        }
      } catch (err) {
        console.error('Failed to parse deep link URL:', err);
      }
    });

    // Capacitor's addListener returns a Promise<PluginListenerHandle>: it must be awaited to remove.
    let showListener: Promise<{ remove: () => unknown }> | undefined;
    let hideListener: Promise<{ remove: () => unknown }> | undefined;
    let shownListener: Promise<{ remove: () => unknown }> | undefined;

    // iOS only: the keyboard covers the web view there. Android shrinks the web view itself, so
    // applying the keyboard height as well would push sheets up twice (useAndroidKeyboardInset).
    if (Capacitor.getPlatform() === 'ios') {
      try {
        showListener = Keyboard.addListener('keyboardWillShow', (info) => {
          document.documentElement.setAttribute('data-keyboard-open', 'true');
          document.documentElement.style.setProperty('--keyboard-height', `${info.keyboardHeight}px`);
        });

        // The page just got shorter: keep the field being typed in on screen.
        shownListener = Keyboard.addListener('keyboardDidShow', () => {
          const field = document.activeElement;
          if (field?.closest('.keyboard-viewport')) field.scrollIntoView({ block: 'nearest' });
        });

        hideListener = Keyboard.addListener('keyboardWillHide', () => {
          document.documentElement.removeAttribute('data-keyboard-open');
          document.documentElement.style.setProperty('--keyboard-height', '0px');
          // Reset viewport scroll to fix iOS shifted webview bug
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          document.body.scrollTop = 0;
        });
      } catch (e) {
        console.error('Keyboard listeners registration failed:', e);
      }
    }

    return () => {
      void Promise.resolve(showListener).then((h) => h?.remove?.()).catch(() => undefined);
      void Promise.resolve(shownListener).then((h) => h?.remove?.()).catch(() => undefined);
      void Promise.resolve(hideListener).then((h) => h?.remove?.()).catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    let syncInProgress = false;

    const handleOnline = async () => {
      if (syncInProgress) return;
      syncInProgress = true;
      try {
        const { processed } = await processOfflineQueue();
        if (processed > 0) {
          await queryClient.invalidateQueries();
        } else {
          queryClient.invalidateQueries();
        }
      } finally {
        syncInProgress = false;
      }
    };

    // Catch-up & Midnight Automated Brain Dump Note AI Organization on iOS
    const getLocalDateString = () => {
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const processYesterdayUnorganizedBrainDumps = async () => {
      try {
        const todayStr = getLocalDateString();

        const { data: existingFolders } = await supabase.from('note_folders').select('*');
        let orgFolder = (existingFolders || []).find((f: any) => f.name.toLowerCase() === 'organized brain dumps');
        if (!orgFolder) {
          const { data: createdFolder } = await supabase.from('note_folders').insert({ name: 'Organized Brain Dumps', sort_order: 1 }).select().single();
          orgFolder = createdFolder;
        }

        const { data: userNotes } = await supabase
          .from('notes')
          .select('*')
          .eq('is_brain_dump', true)
          .lt('note_date', todayStr)
          .is('ai_analysis', null)
          .order('created_at', { ascending: false });

        if (userNotes && userNotes.length > 0) {
          for (const rawDump of userNotes) {
            const cleanBody = (rawDump.body || '').replace(/\*\*🕒[^\n]+\*\*/g, '').replace(/New Day Started\. Capture your thoughts\.\.\./g, '').trim();
            if (!cleanBody || cleanBody.length < 5) continue;
            try {
              const briefSystemPrompt = `You are lifeOS Executive Summarizer. Analyze this brain dump. Produce a BRIEF, CONCISE, bulleted summary of key insights, action points, and ideas. DO NOT extend or add conversational fluff. Keep it strictly focused and brief. Return JSON: {"summary": "...", "clarity_score": 90, "insights": ["..."], "tasks": [{"title": "..."}], "projects_or_notes": [{"title": "...", "content": "..."}]}`;
              const resText = await askAI(briefSystemPrompt, cleanBody, true);
              const parsed = extractJSON(resText);

              const formattedContent = [
                `### 📌 Brief Summary\n${parsed?.summary || 'Concise daily dump organization.'}`,
                parsed?.insights?.length ? `\n### 💡 Key Takeaways\n${parsed.insights.map((i: string) => `- ${i}`).join('\n')}` : '',
                parsed?.tasks?.length ? `\n### ⚡ Action Items\n${parsed.tasks.map((t: any) => `- ${t.title}`).join('\n')}` : '',
                parsed?.projects_or_notes?.length ? `\n### 📝 Core Ideas\n${parsed.projects_or_notes.map((p: any) => `**${p.title}:** ${p.content}`).join('\n')}` : '',
                `\n---\n### 🕒 Raw Thoughts Log\n${rawDump.body || ''}`,
              ].filter(Boolean).join('\n');

              // Update existing note in-place (Single Unified Note per Day - No Duplicate Notes)
              let organizedTitle = rawDump.title;
              if (rawDump.note_date) {
                const parts = rawDump.note_date.split('T')[0].split('-');
                if (parts.length === 3) {
                  organizedTitle = `${parseInt(parts[2], 10)}/${parseInt(parts[1], 10)}`;
                }
              }
              await supabase.from('notes').update({
                title: organizedTitle,
                body: formattedContent,
                ai_analysis: parsed,
                folder_id: orgFolder?.id || null,
                is_brain_dump: true,
                updated_at: new Date().toISOString(),
              }).eq('id', rawDump.id);

              // Delete any duplicate organized note for this date if it existed previously
              if (rawDump.note_date) {
                await supabase
                  .from('notes')
                  .delete()
                  .eq('note_date', rawDump.note_date)
                  .ilike('title', '% organized%')
                  .neq('id', rawDump.id);
              }
              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                new Notification('Brain Dump Organized', {
                  body: 'AI finished organizing your past brain dump notes.',
                  tag: 'brain-dump-auto-organized',
                });
              }
            } catch (err) {
              console.warn('Auto-organize note failed for', rawDump.id, err);
            }
          }
        }
      } catch (e) {
        console.error('Catch-up brain dump auto-organize failed:', e);
      }
    };

    void processYesterdayUnorganizedBrainDumps();

    window.addEventListener('online', handleOnline);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isOnline()) {
        void handleOnline();
        void processYesterdayUnorganizedBrainDumps();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // 🔇 DRASTICALLY reduced from 10s → 120s to stop burning API egress.
    // The offline queue drains on every visibility change and online event anyway.
    const pollInterval = setInterval(() => {
      if (isOnline()) {
        void handleOnline();
      }
    }, 120_000);

    // Listen for background sync messages from the service worker
    if ('serviceWorker' in navigator) {
      const onMessage = (event: MessageEvent) => {
        const data: unknown = event.data;
        if (typeof data === 'object' && data !== null && 'type' in data && (data as { type?: unknown }).type === 'LIFEOS_SYNC_OFFLINE_QUEUE') {
          void handleOnline();
        }
      };
      navigator.serviceWorker.addEventListener('message', onMessage);
      return () => {
        clearInterval(pollInterval);
        window.removeEventListener('online', handleOnline);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        navigator.serviceWorker.removeEventListener('message', onMessage);
      };
    }

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // PWA: when a new service worker takes over, reload so the app gets latest code.
  // Guard: skip the very first controllerchange that fires when the SW claims the
  // page on initial load — only reload for *subsequent* SW updates.
  const swClaimedRef = useRef(false);
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    // Mark that the current controller is already known
    if (navigator.serviceWorker.controller) swClaimedRef.current = true;
    const reloadWhenNewController = () => {
      if (!swClaimedRef.current) {
        // First claim on page load — don't reload
        swClaimedRef.current = true;
        return;
      }

      // Guard against infinite reload loops (e.g. from browser bugs or conflicting scripts)
      try {
        const lastReload = sessionStorage.getItem('pwa_reload_time');
        const now = Date.now();
        if (lastReload && now - parseInt(lastReload, 10) < 10000) {
          return;
        }
        sessionStorage.setItem('pwa_reload_time', now.toString());
      } catch {
        // Fallback if sessionStorage is disabled or blocked
      }

      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', reloadWhenNewController);
    return () => navigator.serviceWorker.removeEventListener('controllerchange', reloadWhenNewController);
  }, []);

  // PWA: check for updates on load and when app becomes visible (e.g. user returns to tab).
  // Throttle to at most once per 30 s so rapid mobile visibility toggles don't
  // hammer the network and trigger repeated SW activations.
  const lastUpdateCheckRef = useRef(0);
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const SW_UPDATE_THROTTLE_MS = 30_000; // 30 seconds
    const checkForUpdates = () => {
      const now = Date.now();
      if (now - lastUpdateCheckRef.current < SW_UPDATE_THROTTLE_MS) return;
      lastUpdateCheckRef.current = now;
      navigator.serviceWorker.ready.then((reg) => reg.update()).catch(() => {});
    };
    checkForUpdates();
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkForUpdates();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  return (
    <>
      <UserAppSettingsBridge />
      <ThemeSync />
      <I18nSync />
      <Analytics />
      <BrowserRouter>
        <RouterNavigateBridge navigateRef={navigateRef} />
        <FaviconSync />
        {/* Android APK only; each renders nothing elsewhere. */}
        <AndroidAuthDeepLinks />
        <AndroidBackNavigation />
        <AndroidNotifications />
        <ConsentHost />
        <Routes>
          {/* Android APK only (redirects home elsewhere). Outside AppShell: full screen, no account data. */}
          <Route path="/permissions" element={<PermissionsOnboarding />} />
          <Route path="/privacy" element={<Legal page="privacy" />} />
          <Route path="/terms" element={<Legal page="terms" />} />
          <Route path="/delete-account" element={<Legal page="delete-account" />} />
          <Route path="/login" element={<RequireGuest><Login /></RequireGuest>} />
          <Route path="/signup" element={<RequireGuest><Signup /></RequireGuest>} />
          <Route path="/forgot-password" element={<RequireGuest><ForgotPassword /></RequireGuest>} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/" element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route index element={<Dashboard />} />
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
              <Route path="*" element={<Navigate to="/" replace />} />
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
