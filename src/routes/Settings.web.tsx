import { useState, useEffect, useLayoutEffect } from 'react';
import {
  Shield,
  Download,
  Upload,
  Trash2,
  Moon,
  Sun,
  Database,
  Info,
  RefreshCw,
  Smartphone,
  Check,
  Bell,
  ChevronUp,
  ChevronDown,
  User,
  RotateCcw,
  MapPin,
  HelpCircle,
  BookOpen,
  ChevronRight,
  Sparkles,
  Puzzle,
  Zap,
  Search,
  X,
  Palette,
  SlidersHorizontal,
  CreditCard,
  LayoutGrid,
  Bot,
  Compass,
  CheckCircle2,
  Target,
  Lock,
  PanelBottom,
} from 'lucide-react';
import packageJson from '../../package.json';
import { CheckForUpdatesButton } from '../components/settings/CheckForUpdatesButton';
import { cn } from '../components/ui/cn';
import {
  useUIStore,
  DASHBOARD_MODES,
  DASHBOARD_MODE_LABELS,
  DEFAULT_DESKTOP_NAV,
  ACCENT_THEMES,
  ACCENT_THEME_LABELS,
  type AccentTheme,
  type DashboardMode,
} from '../stores/useUIStore';
import { useAuth } from '../hooks/useAuth';
import { useTaskLists } from '../hooks/useTasks';
import { useArchivedHabits, useUnarchiveHabit } from '../hooks/useHabits';
import { useEffectiveTheme } from '../lib/theme';
import { LanguageSelector } from '../components/settings/LanguageSelector';
import { dbUtils } from '../db/database';
import { resetDatabase } from '../db/seed';
import { Button, ConfirmSheet, Input, Spinner } from '../components/ui';
import { NAV_ITEMS } from '../components/navItems';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { usePrayerNotificationSettings } from '../hooks/usePrayerHabits';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { searchCities, reverseGeocodeLabel } from '../lib/prayerGeocoding';
import type { GeocodeHit } from '../lib/prayerGeocoding';
import { AndroidFontSettings } from '../components/settings/AndroidFontSettings';
import { AISettingsSection } from '../components/AISettingsSection';
import { AccountSecuritySection } from '../components/AccountSecuritySection';
import { BankAccountsSettingsSection } from '../components/BankAccountsSettingsSection';
import { QuranOfflineDownloader } from '../components/QuranOfflineDownloader';
import { isIosWebAutoDownloadUnavailable } from '../../lib/quran-memorizer/src/services/quranAudioDownloader';
import { DeviceSyncHub } from '../components/integrations/DeviceSyncHub';
import { PageWidgetsSection } from '../components/settings/PageWidgetsSection';
import { isAndroidNative } from '../lib/androidAuth';
import { AndroidSettingsList } from '../components/settings/AndroidSettingsList';
import { AndroidBottomBarSettings } from '../components/settings/AndroidBottomBarSettings';

export interface SettingsNavItem {
  id: string;
  label: string;
  category: 'General' | 'Personalization' | 'Modules' | 'System';
  icon: React.ComponentType<{ size?: number; className?: string }>;
  keywords: string;
}

const SETTINGS_NAV: SettingsNavItem[] = [
  { id: 'account', label: 'Account', category: 'General', icon: User, keywords: 'user email profile avatar login signout' },
  { id: 'appearance', label: 'Appearance', category: 'General', icon: Palette, keywords: 'font text size typeface theme dark mode light accent color glass background wallpaper material you dynamic language arabic egyptian لغة عربي مصري' },
  { id: 'defaults', label: 'App defaults', category: 'General', icon: SlidersHorizontal, keywords: 'default tab task view calendar modals' },
  { id: 'shortcuts', label: 'Connect Devices & Sync', category: 'General', icon: Zap, keywords: 'android pwa ios chronos windows linux chrome extension screentime sleep sms shortcuts' },

  { id: 'layout', label: 'Layout & widgets', category: 'Personalization', icon: LayoutGrid, keywords: 'dashboard widgets order hide reorder drag nav items' },
  { id: 'ai', label: 'AI Integration', category: 'Personalization', icon: Bot, keywords: 'gemini groq openai api key artificial intelligence assistant model' },
  { id: 'notifications', label: 'Notifications', category: 'Personalization', icon: Bell, keywords: 'push alerts reminders sound' },

  { id: 'prayer', label: 'Prayer times', category: 'Modules', icon: Compass, keywords: 'athan azan fajr dhuhr asr maghrib isha cairo gps city' },
  { id: 'habits', label: 'Habits', category: 'Modules', icon: CheckCircle2, keywords: 'habits routines streaks archive unarchive' },
  { id: 'goals', label: 'Goals & targets', category: 'Modules', icon: Target, keywords: 'autopilot sleep target screen report weekly habits' },
  { id: 'accounts', label: 'Bank accounts', category: 'Modules', icon: CreditCard, keywords: 'finance transactions balance banks cards currencies' },
  { id: 'privacy', label: 'Privacy & analytics', category: 'Modules', icon: Lock, keywords: 'blur sensitive numbers privacy tips wrap report' },

  { id: 'data', label: 'Data & backup', category: 'System', icon: Database, keywords: 'export import backup restore clear json sync quran audio offline download' },
  { id: 'extension', label: 'Browser Extension', category: 'System', icon: Puzzle, keywords: 'chrome extension screen time tracking' },
  { id: 'help', label: 'Help & Docs', category: 'System', icon: HelpCircle, keywords: 'wiki documentation tour guide assistant guide faq' },
  { id: 'about', label: 'About', category: 'System', icon: Info, keywords: 'version release storage local developer restart tour' },
];

/** Listed after Account when the APK passes its section in (see Settings.android.tsx). */
const ANDROID_NAV_ITEM: SettingsNavItem = {
  id: 'android', label: 'Android', category: 'General', icon: Smartphone,
  keywords: 'permissions wallpaper colours dynamic material you background sync screen time health sms app version',
};

const ANDROID_BAR_NAV_ITEM: SettingsNavItem = {
  id: 'bottombar', label: 'Bottom bar', category: 'Personalization', icon: PanelBottom,
  keywords: 'navigation tabs pinned reorder menu',
};

const ESSENTIAL_SETTINGS_IDS = new Set([
  'android',
  'account',
  'appearance',
  'layout',
  'prayer',
  'goals',
  'shortcuts',
  'help',
]);

const ADVANCED_ONLY_SETTINGS_IDS = SETTINGS_NAV
  .map((item) => item.id)
  .filter((id) => !ESSENTIAL_SETTINGS_IDS.has(id));

/** Single shared toggle-switch look used across every settings section, so on/off controls
 *  render identically instead of each section rolling its own button + color. */
function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "relative w-11 h-6 rounded-full shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        checked ? "bg-primary" : "bg-secondary",
        disabled && "opacity-50 cursor-not-allowed"
      )}
    >
      <span
        className={cn(
          "absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform",
          checked ? "translate-x-5" : "translate-x-0"
        )}
      />
    </button>
  );
}

/** A settings row: icon + title + description on the left, a single control on the right.
 *  Used to keep every "toggle-style" row in this page visually identical. */
function SettingsRow({
  icon,
  title,
  description,
  control,
  divider = true,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  control: React.ReactNode;
  divider?: boolean;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-4", divider && "pt-4 border-t border-border first:pt-0 first:border-t-0")}>
      <div className="flex items-center gap-3 min-w-0">
        {icon}
        <div className="min-w-0">
          <p className="font-medium">{title}</p>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {control}
    </div>
  );
}

export default function SettingsPage({
  androidSection,
  androidNotifications,
}: {
  androidSection?: React.ReactNode;
  /** Android APK: replaces the web push section. */
  androidNotifications?: React.ReactNode;
} = {}) {
  const { user } = useAuth();
  // The APK drops desktop and browser-extension options, and shows a list that opens one section at a time.
  const isApk = androidSection != null;
  const settingsNav = isApk
    ? [
        SETTINGS_NAV[0],
        ANDROID_NAV_ITEM,
        ANDROID_BAR_NAV_ITEM,
        ...SETTINGS_NAV.slice(1).filter((item) => item.id !== 'extension'),
      ]
    : SETTINGS_NAV;
  const {
    privacyMode,
    togglePrivacyMode,
    analyticsShowTips,
    setAnalyticsShowTips,
    showWrappedReport,
    setShowWrappedReport,
    theme,
    setTheme,
    accentTheme,
    setAccentTheme,
    platformUIOverride,
    setPlatformUIOverride,
    showSystemTray,
    setShowSystemTray,
    showAppFooter,
    setShowAppFooter,
    showTaskCreatedTime,
    setShowTaskCreatedTime,
    quranAutoDownloadAudio,
    setQuranAutoDownloadAudio,
    mobileNavItems,
    setMobileNavItems,
    desktopNavOrder,
    desktopNavVisible,
    toggleDesktopNavItem,
    moveDesktopNavItem,
    resetDesktopNavItems,
    defaultTab,
    setDefaultTab,
    defaultTaskView,
    setDefaultTaskView,
    defaultTaskListId,
    setDefaultTaskListId,
    dashboardMode,
    setDashboardMode,
    prayerLocationMode,
    setPrayerLocationMode,
    prayerLocationLabel,
    setPrayerLocation,
    reportSleepTarget,
    reportScreenTarget,
    reportTasksTarget,
    reportHabitsTarget,
    reportAutopilotEnabled,
    reportSleepTargetCurrent,
    reportScreenTargetCurrent,
    reportHabitsTargetCurrent,
    setReportSleepTarget,
    setReportScreenTarget,
    setReportTasksTarget,
    setReportHabitsTarget,
    setReportAutopilotEnabled,
    setReportSleepTargetCurrent,
    setReportScreenTargetCurrent,
    setReportHabitsTargetCurrent,
    settingsComplexityMode,
    setSettingsComplexityMode,
  } = useUIStore();
  const navigate = useNavigate();
  const { data: taskLists = [] } = useTaskLists();
  const { data: archivedHabits = [] } = useArchivedHabits();
  const unarchiveHabit = useUnarchiveHabit();
  const push = usePushNotifications();
  const prayerNotif = usePrayerNotificationSettings();
  const effectiveTheme = useEffectiveTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState<string>('account');
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const requestedSection =
    searchParams.get('section')?.trim() || location.hash.replace(/^#(?:settings-)?/, '').trim();
  /** The APK's open section; null shows the list. */
  const apkSection = isApk && settingsNav.some((item) => item.id === requestedSection) ? requestedSection : null;

  useLayoutEffect(() => {
    if (isApk) document.querySelector<HTMLElement>('[data-lifeos-scroll-root]')?.scrollTo?.({ top: 0 });
  }, [isApk, apkSection]);

  // Deep-link directly to a Settings section via ?section=<id> or #settings-<id>
  useEffect(() => {
    const paramSection = searchParams.get('section')?.trim();
    const hashSection = location.hash ? location.hash.replace(/^#(?:settings-)?/, '').trim() : '';
    const targetId = paramSection || hashSection;
    if (!targetId || isApk) return;
    if (targetId !== ANDROID_NAV_ITEM.id && !SETTINGS_NAV.some((item) => item.id === targetId)) return;

    if (!ESSENTIAL_SETTINGS_IDS.has(targetId) && useUIStore.getState().settingsComplexityMode === 'simple') {
      setSettingsComplexityMode('advanced');
    }

    setActiveSection(targetId);
    const timer = window.setTimeout(() => {
      document.getElementById(`settings-${targetId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [searchParams, location.hash, setSettingsComplexityMode, isApk]);

  // Track active section as user scrolls
  useEffect(() => {
    const sectionIds = [...SETTINGS_NAV, ANDROID_NAV_ITEM].map((item) => `settings-${item.id}`);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible && visible.target.id) {
          const rawId = visible.target.id.replace('settings-', '');
          setActiveSection(rawId);
        }
      },
      { rootMargin: '-10% 0px -70% 0px', threshold: 0 }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null);
  const [prayerCityQuery, setPrayerCityQuery] = useState('');
  const [prayerCityHits, setPrayerCityHits] = useState<GeocodeHit[]>([]);
  const [prayerCityLoading, setPrayerCityLoading] = useState(false);
  const [prayerGeoLoading, setPrayerGeoLoading] = useState(false);
  const [prayerGeoError, setPrayerGeoError] = useState<string | null>(null);

  // Report targets are typed numbers, so they're batched into a draft and only written to the
  // store (and the "current" trackers used elsewhere in the app) when Save is pressed — that
  // avoids persisting a half-typed number on every keystroke.
  const [targetDraft, setTargetDraft] = useState({
    sleep: reportSleepTarget,
    screen: reportScreenTarget,
    habits: reportHabitsTarget,
    tasks: reportTasksTarget,
  });
  const [targetsSaved, setTargetsSaved] = useState(false);
  const targetsDirty =
    targetDraft.sleep !== reportSleepTarget ||
    targetDraft.screen !== reportScreenTarget ||
    targetDraft.habits !== reportHabitsTarget ||
    targetDraft.tasks !== reportTasksTarget;

  useEffect(() => {
    if (targetsDirty) return; // don't clobber an in-progress edit if the store changes elsewhere (e.g. autopilot)
    setTargetDraft({
      sleep: reportSleepTarget,
      screen: reportScreenTarget,
      habits: reportHabitsTarget,
      tasks: reportTasksTarget,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportSleepTarget, reportScreenTarget, reportHabitsTarget, reportTasksTarget]);

  const handleSaveTargets = () => {
    setReportSleepTarget(targetDraft.sleep);
    setReportScreenTarget(targetDraft.screen);
    setReportHabitsTarget(targetDraft.habits);
    setReportTasksTarget(targetDraft.tasks);
    if (!reportAutopilotEnabled) {
      setReportSleepTargetCurrent(targetDraft.sleep);
      setReportScreenTargetCurrent(targetDraft.screen);
      setReportHabitsTargetCurrent(targetDraft.habits);
    }
    setTargetsSaved(true);
    setTimeout(() => setTargetsSaved(false), 2000);
  };

  const handleDiscardTargets = () => {
    setTargetDraft({
      sleep: reportSleepTarget,
      screen: reportScreenTarget,
      habits: reportHabitsTarget,
      tasks: reportTasksTarget,
    });
  };

  const handleToggleAutopilot = () => {
    const nextState = !reportAutopilotEnabled;
    setReportAutopilotEnabled(nextState);
    if (nextState) {
      // Initialize current targets to the (saved) ultimate targets
      setReportSleepTargetCurrent(reportSleepTarget);
      setReportScreenTargetCurrent(reportScreenTarget);
      setReportHabitsTargetCurrent(reportHabitsTarget);
    }
  };

  useEffect(() => {
    if (prayerLocationMode !== 'city') {
      setPrayerCityHits([]);
      return;
    }
    const q = prayerCityQuery.trim();
    if (q.length < 2) {
      setPrayerCityHits([]);
      return;
    }
    const t = window.setTimeout(() => {
      setPrayerCityLoading(true);
      searchCities(q)
        .then(setPrayerCityHits)
        .catch(() => setPrayerCityHits([]))
        .finally(() => setPrayerCityLoading(false));
    }, 400);
    return () => window.clearTimeout(t);
  }, [prayerCityQuery, prayerLocationMode]);

  const handlePrayerDeviceLocation = () => {
    if (!navigator.geolocation) {
      setPrayerGeoError('Geolocation is not supported in this browser.');
      return;
    }
    setPrayerGeoLoading(true);
    setPrayerGeoError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const la = pos.coords.latitude;
        const ln = pos.coords.longitude;
        try {
          const label = await reverseGeocodeLabel(la, ln);
          setPrayerLocation(la, ln, label);
        } catch {
          setPrayerGeoError('Could not resolve city name.');
        } finally {
          setPrayerGeoLoading(false);
        }
      },
      (err) => {
        setPrayerGeoLoading(false);
        setPrayerGeoError(err?.message || 'Could not read device location.');
      },
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 300_000 }
    );
  };

  // Export data
  const handleExport = () => {
    try {
      const data = dbUtils.exportAll();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lifeos-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setExportStatus('Data exported successfully!');
      setTimeout(() => setExportStatus(null), 3000);
    } catch {
      setExportStatus('Export failed. Please try again.');
      setTimeout(() => setExportStatus(null), 3000);
    }
  };

  // Import data
  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const success = dbUtils.importAll(text);
        if (success) {
          setImportStatus('Data imported successfully! Refreshing...');
          setTimeout(() => {
            window.location.reload();
          }, 1500);
        } else {
          setImportStatus('Import failed. Invalid file format.');
          setTimeout(() => setImportStatus(null), 3000);
        }
      } catch {
        setImportStatus('Import failed. Please check the file.');
        setTimeout(() => setImportStatus(null), 3000);
      }
    };
    input.click();
  };

  // Reset data
  const handleReset = async () => {
    setConfirmAction('reset');
  };

  // Clear all data
  const handleClearAll = () => {
    setConfirmAction('clear');
  };

  // Toggle nav item in mobile bar
  const handleToggleNavItem = (href: string) => {
    if (mobileNavItems.includes(href)) {
      // Don't allow removing Settings - it should always be accessible
      if (href === '/settings') return;
      setMobileNavItems(mobileNavItems.filter(item => item !== href));
    } else {
      // Max 5 items
      if (mobileNavItems.length >= 5) return;
      setMobileNavItems([...mobileNavItems, href]);
    }
  };

  const scrollToSettingsSection = (id: (typeof SETTINGS_NAV)[number]['id']) => {
    document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const desktopNavCandidates = NAV_ITEMS.filter((item) => item.href !== '/settings');
  const desktopNavOrderedHrefs = desktopNavOrder.length
    ? [...desktopNavOrder, ...DEFAULT_DESKTOP_NAV.filter((href) => !desktopNavOrder.includes(href))]
    : [...DEFAULT_DESKTOP_NAV];
  const desktopNavSettingItems = desktopNavOrderedHrefs
    .map((href) => desktopNavCandidates.find((item) => item.href === href))
    .filter((item, index, items): item is (typeof NAV_ITEMS)[number] => !!item && items.findIndex((candidate) => candidate?.href === item.href) === index);

  const isSimpleMode = !isApk && settingsComplexityMode === 'simple' && !searchQuery.trim();

  const filteredNavItems = settingsNav.filter((item) => {
    if (isSimpleMode && !ESSENTIAL_SETTINGS_IDS.has(item.id)) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q);
  });

  const categories = ['General', 'Personalization', 'Modules', 'System'] as const;

  return (
    <div
      data-android-settings={isApk ? '' : undefined}
      className="space-y-6 w-full max-w-7xl mx-auto px-3 sm:px-6 pb-28 sm:pb-12"
    >
      {isSimpleMode && (
        <style>{`${ADVANCED_ONLY_SETTINGS_IDS.map((id) => `[data-settings-pane] > #settings-${id}`).join(', ')} { display: none !important; }`}</style>
      )}
      {isApk && !apkSection && (
        <AndroidSettingsList
          items={filteredNavItems}
          query={searchQuery}
          onQueryChange={setSearchQuery}
          email={user?.email}
          onOpen={(id) => navigate({ search: `?section=${id}` })}
          onTour={() => {
            useUIStore.getState().restartTour();
            navigate('/dashboard');
          }}
        />
      )}
      {apkSection && <style>{`[data-settings-pane] > :not(#settings-${apkSection}) { display: none !important; }`}</style>}
      {!isApk && (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-0.5">
            {isSimpleMode
              ? 'Essential preferences & 1-click device sync'
              : 'Manage preferences, customize appearance, and configure integrations'}
          </p>
          {user ? (
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>Signed in as <strong>{user.email}</strong>. Preferences sync to cloud automatically.</span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex rounded-xl border border-border bg-secondary/50 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setSettingsComplexityMode('simple')}
              className={cn(
                'px-3 py-1.5 rounded-lg transition-colors',
                settingsComplexityMode === 'simple'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Essentials
            </button>
            <button
              type="button"
              onClick={() => setSettingsComplexityMode('advanced')}
              className={cn(
                'px-3 py-1.5 rounded-lg transition-colors',
                settingsComplexityMode === 'advanced'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              All Settings
            </button>
          </div>

          {/* Global Quick Action: Replay Tour */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              useUIStore.getState().restartTour();
              navigate('/dashboard');
            }}
            className="gap-2 shrink-0 text-xs"
          >
            <RotateCcw size={14} />
            <span>Take 30s Tour</span>
          </Button>
        </div>
      </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 lg:items-start">
        {/* Sticky Desktop & Mobile Settings Navigation */}
        {!isApk && <aside className="lg:w-64 shrink-0 lg:sticky lg:top-4 z-20 space-y-3">
          {/* Quick Search Field */}
          <div className="relative">
            <Search size={15} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search settings..."
              className="w-full ps-9 pe-8 py-2 text-xs rounded-xl bg-secondary/50 border border-border focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all placeholder:text-muted-foreground"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Navigation Items (Categorized on desktop, horizontal chip on mobile) */}
          <nav
            aria-label="Settings sections"
            className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0 p-1 lg:p-2 rounded-xl bg-card/60 border border-border/60 backdrop-blur-xs lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto"
          >
            {searchQuery.trim() ? (
              // Search Filtered flat list
              filteredNavItems.length > 0 ? (
                filteredNavItems.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      scrollToSettingsSection(id);
                      setActiveSection(id);
                    }}
                    className={cn(
                      "flex items-center gap-2.5 text-start text-xs px-3 py-2 rounded-lg whitespace-nowrap transition-all shrink-0 lg:shrink w-full",
                      activeSection === id
                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/70 font-medium"
                    )}
                  >
                    <Icon size={15} className="shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))
              ) : (
                <div className="p-3 text-center text-xs text-muted-foreground">
                  No matching settings found
                </div>
              )
            ) : (
              // Grouped by Category
              categories.map((cat) => {
                const itemsInCat = settingsNav.filter(
                  (item) => item.category === cat && (!isSimpleMode || ESSENTIAL_SETTINGS_IDS.has(item.id))
                );
                if (itemsInCat.length === 0) return null;
                return (
                  <div key={cat} className="space-y-0.5 mb-2.5 last:mb-0">
                    <div className="hidden lg:block px-3 py-1 text-caption font-bold text-ink-3">
                      {cat}
                    </div>
                    {itemsInCat.map(({ id, label, icon: Icon }) => {
                      const isActive = activeSection === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            scrollToSettingsSection(id);
                            setActiveSection(id);
                          }}
                          className={cn(
                            "flex items-center gap-2.5 text-start text-xs px-3 py-2 rounded-lg whitespace-nowrap transition-all shrink-0 lg:shrink w-full",
                            isActive
                              ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                              : "text-muted-foreground hover:text-foreground hover:bg-secondary/70 font-medium"
                          )}
                        >
                          <Icon size={15} className="shrink-0" />
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </nav>
        </aside>}

        <div data-settings-pane className={cn('flex-1 min-w-0 space-y-10', isApk && !apkSection && 'hidden')}>
      {/* Account */}
      <section id="settings-account" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Account</h2>
        </div>
        <div className="p-4">
          <AccountSecuritySection />
        </div>
      </section>

      {androidSection}
      {isApk && <AndroidBottomBarSettings />}

      {/* Connect Devices & Sync */}
      <section id="settings-shortcuts" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-semibold flex items-center gap-2">
              <Zap size={18} className="text-amber-400" />
              Connect Devices &amp; Sync
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Zero-config setup for Browser Extension, Windows/Linux Chronos, iPhone, and Android
            </p>
          </div>
        </div>
        <div className="p-4 space-y-3">
          <DeviceSyncHub />
        </div>
      </section>

      {/* Appearance */}
      <section id="settings-appearance" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Appearance</h2>
        </div>
        <div className="p-4 space-y-4">
          {/* Language & Dialect */}
          <LanguageSelector />
          {isApk && <AndroidFontSettings />}
          {/* Theme Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {effectiveTheme === 'dark' ? <Moon size={20} /> : <Sun size={20} />}
              <div>
                <p className="font-medium">Theme</p>
                <p className="text-sm text-muted-foreground">
                  {theme === 'system'
                    ? `Match device (${effectiveTheme === 'dark' ? 'Dark' : 'Light'})`
                    : theme === 'dark'
                    ? 'Dark mode'
                    : 'Light mode'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 bg-secondary rounded-lg">
              <button
                onClick={() => setTheme('system')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors",
                  theme === 'system' ? "bg-background shadow text-foreground font-semibold" : "hover:bg-background/50 text-muted-foreground"
                )}
                title="Match system appearance automatically"
              >
                <Smartphone size={15} />
                <span>Auto</span>
              </button>
              <button
                onClick={() => setTheme('light')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors",
                  theme === 'light' ? "bg-background shadow text-foreground font-semibold" : "hover:bg-background/50 text-muted-foreground"
                )}
                title="Always Light mode"
              >
                <Sun size={15} />
                <span>Light</span>
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors",
                  theme === 'dark' ? "bg-background shadow text-foreground font-semibold" : "hover:bg-background/50 text-muted-foreground"
                )}
                title="Always Dark mode"
              >
                <Moon size={15} />
                <span>Dark</span>
              </button>
            </div>
          </div>

          {/* Accent color */}
          <div className="pt-2 border-t border-border">
            <p className="font-medium mb-2">Accent color</p>
            <p className="text-sm text-muted-foreground mb-3">Choose a color for buttons, links, and focus rings</p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {ACCENT_THEMES.map((accent) => {
                const isSelected = accentTheme === accent;
                const swatchColor = accent === 'zinc' ? 'hsl(240 4% 46%)' : accent === 'blue' ? 'hsl(217 91% 60%)' : accent === 'green' ? 'hsl(142 71% 45%)' : accent === 'violet' ? 'hsl(258 90% 66%)' : accent === 'rose' ? 'hsl(350 89% 60%)' : 'hsl(38 92% 50%)';
                return (
                  <button
                    key={accent}
                    type="button"
                    onClick={() => setAccentTheme(accent as AccentTheme)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 p-2.5 rounded-lg border-2 transition-colors",
                      isSelected ? "border-primary bg-primary/10" : "border-border hover:border-muted-foreground/50"
                    )}
                  >
                    <span
                      className="w-8 h-8 rounded-full shrink-0 border-2 border-white/20 shadow-inner"
                      style={{ backgroundColor: swatchColor }}
                    />
                    <span className="text-xs font-medium">{ACCENT_THEME_LABELS[accent as AccentTheme]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Platform UI Override (desktop wrappers and browsers) */}
          {!isApk && <div className="pt-4 border-t border-border">
            <p className="font-medium mb-1">Platform UI Theme</p>
            <p className="text-sm text-muted-foreground mb-3">
              Force the layout and styling to resemble either a web application or a native desktop app, or let it detect automatically.
            </p>
            <select
              aria-label="Platform UI theme"
              value={platformUIOverride}
              onChange={(e) => setPlatformUIOverride(e.target.value as 'auto' | 'web' | 'pake' | 'linux')}
              className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="auto">Auto (Detect desktop wrapper)</option>
              <option value="web">Web UI Style</option>
              <option value="linux">Linux Desktop (GNOME / Adwaita) Style</option>
              <option value="pake">Windows Desktop Style</option>
            </select>
          </div>}

          {/* Desktop Tray & App Indicator Toggle */}
          {!isApk && <SettingsRow
            title="Desktop System Tray & App Indicator"
            description="Show or hide the background status icon / AppIndicator in the Linux and Windows system tray."
            control={<ToggleSwitch checked={showSystemTray} onChange={() => setShowSystemTray(!showSystemTray)} label="Desktop system tray" />}
          />}

          {/* App Footer Toggle (the Android shell has no footer) */}
          {!isApk && <SettingsRow
            title="Footer"
            description={'Show or hide the bottom bar ("Made with ❤️ by Ghassan", GitHub link, and sync status).'}
            control={<ToggleSwitch checked={showAppFooter} onChange={() => setShowAppFooter(!showAppFooter)} label="App footer" />}
          />}

          {/* Task added-time Toggle */}
          <SettingsRow
            title="Time added on tasks"
            description="Show when each task was created on its row in the task list. Off by default."
            control={<ToggleSwitch checked={showTaskCreatedTime} onChange={() => setShowTaskCreatedTime(!showTaskCreatedTime)} label="Time added on tasks" />}
          />
        </div>
      </section>

      <div id="settings-defaults" className="space-y-10 scroll-mt-20">
      {/* Default Pages */}
      <section className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Default Pages</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Choose the default page when opening the app and the default todo list.
          </p>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <p className="font-medium mb-2">Default tab</p>
            <p className="text-sm text-muted-foreground mb-2">Opening the app will show this page first</p>
            <select
              aria-label="Default tab"
              value={defaultTab}
              onChange={(e) => setDefaultTab(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              {NAV_ITEMS.filter((n) => n.href !== '/settings').map((item) => {
                const val = item.href.slice(1);
                return (
                  <option key={item.href} value={val}>
                    {item.label}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <p className="font-medium mb-2">Default Tasks view</p>
            <p className="text-sm text-muted-foreground mb-2">When opening Tasks, show this view by default (works on mobile too)</p>
            <select
              aria-label="Default tasks view"
              value={(defaultTaskView ?? defaultTaskListId) ?? ''}
              onChange={(e) => {
                const v = e.target.value || null;
                setDefaultTaskView(v);
                setDefaultTaskListId(v);
              }}
              className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">Today (default)</option>
              <optgroup label="Smart lists">
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="upcoming">Upcoming</option>
                <option value="all">All Tasks</option>
                <option value="completed">Completed</option>
              </optgroup>
              {taskLists.length > 0 && (
                <optgroup label="My lists">
                  {taskLists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
          <div className="rounded-lg border border-transparent p-1 -m-1">
            <p className="font-medium mb-2">Default dashboard view</p>
            <p className="text-sm text-muted-foreground mb-2">
              Which layout opens when you go to Dashboard. Syncs across devices when signed in.
            </p>
            <label htmlFor="settings-dashboard-mode" className="sr-only">
              Default dashboard view
            </label>
            <select
              id="settings-dashboard-mode"
              value={dashboardMode}
              onChange={(e) => setDashboardMode(e.target.value as DashboardMode)}
              className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              {DASHBOARD_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {DASHBOARD_MODE_LABELS[mode]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>
    </div>

    <BankAccountsSettingsSection />

    <div id="settings-layout" className="space-y-10 scroll-mt-20">
      <PageWidgetsSection variant="web" />

      {/* Desktop Navigation (hidden on phone-width viewports) */}
      <section className="hidden md:block rounded-xl border border-border bg-card overflow-hidden">
        <div className="p-4 border-b border-border flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold">Desktop Sidebar</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Choose which pages appear in the sidebar and their order. Settings always stays at the bottom.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={resetDesktopNavItems} className="shrink-0">
            <RotateCcw size={14} />
            Reset
          </Button>
        </div>
        <ul className="p-2 grid grid-cols-1 xl:grid-cols-2 gap-1">
          {desktopNavSettingItems.map((item, index) => {
            const visible = desktopNavVisible[item.href] !== false;
            return (
              <li
                key={item.href}
                className={cn(
                  "group flex items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-secondary/60",
                  !visible && "opacity-60"
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                    visible ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"
                  )}
                >
                  <item.icon size={16} />
                </span>
                <span className="flex-1 text-sm font-medium truncate">{item.label}</span>
                <div className="flex items-center opacity-60 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => moveDesktopNavItem(item.href, 'up')}
                    disabled={index === 0}
                    className="p-1.5 rounded hover:bg-secondary transition-colors disabled:opacity-30"
                    title="Move up"
                    aria-label={`Move ${item.label} up`}
                  >
                    <ChevronUp size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveDesktopNavItem(item.href, 'down')}
                    disabled={index === desktopNavSettingItems.length - 1}
                    className="p-1.5 rounded hover:bg-secondary transition-colors disabled:opacity-30"
                    title="Move down"
                    aria-label={`Move ${item.label} down`}
                  >
                    <ChevronDown size={16} />
                  </button>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={visible}
                  aria-label={`Show ${item.label} in sidebar`}
                  onClick={() => toggleDesktopNavItem(item.href)}
                  className={cn(
                    "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                    visible ? "bg-primary" : "bg-border"
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform",
                      visible && "translate-x-4"
                    )}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Mobile Navigation (hidden on desktop-width viewports, and in the APK whose navigation bar is fixed) */}
      {!isAndroidNative() && (
      <section className="md:hidden rounded-xl border border-border bg-card overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Mobile Navigation</h2>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-3">
            <Smartphone size={20} />
            <div>
              <p className="font-medium">Bottom Bar Items</p>
              <p className="text-sm text-muted-foreground">
                Choose which items to show (max 5). Settings is always included.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {NAV_ITEMS.map((item) => {
              const isSelected = mobileNavItems.includes(item.href);
              const isSettings = item.href === '/settings';
              const canToggle = !isSettings && (isSelected || mobileNavItems.length < 5);

              return (
                <button
                  key={item.href}
                  onClick={() => canToggle && handleToggleNavItem(item.href)}
                  disabled={!canToggle}
                  className={cn(
                    "flex items-center gap-2 p-3 rounded-lg border text-sm font-medium transition-all",
                    isSelected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground",
                    canToggle && "hover:border-primary/50 cursor-pointer",
                    !canToggle && !isSettings && "opacity-50 cursor-not-allowed",
                    isSettings && "opacity-75"
                  )}
                >
                  <item.icon size={16} />
                  <span className="flex-1 text-start">{item.label}</span>
                  {isSelected && <Check size={14} className="text-green-500" />}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            {mobileNavItems.length}/5 items selected
          </p>
        </div>
      </section>
      )}
      </div>

      {/* AI Integration & Model Fallbacks Section */}
      <AISettingsSection isIOS={false} />

      {/* Task reminders (push notifications) */}
      {androidNotifications ?? (
      <section id="settings-notifications" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Notifications</h2>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Bell size={20} />
              <div>
                <p className="font-medium">Task reminders</p>
                <p className="text-sm text-muted-foreground">
                  Get notified when a task is due (date-only at 12:00 AM, or at set time). Add lifeOS to Home Screen for iOS.
                </p>
              </div>
            </div>
            {push.supported && push.vapidConfigured ? (
              <div className="flex items-center gap-2">
                {push.isEnabled ? (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => push.sendTestNotification()
                        .then(() => setPushStatus('Test sent!'))
                        .catch((e) => {
                          setPushStatus(e?.message ?? 'Test failed');
                        })
                      }
                      disabled={push.isSendingTest}
                      title="Send a generic test notification now"
                    >
                      {push.isSendingTest ? 'Sending...' : 'Test'}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => push.disable().then(() => setPushStatus('Reminders off')).catch(() => setPushStatus('Failed to disable'))}
                      disabled={push.isDisabling}
                    >
                      {push.isDisabling ? '...' : 'Disable'}
                    </Button>
                  </div>
                ) : (
                  <Button
                    onClick={() =>
                      push.enable().then(() => setPushStatus('Reminders on')).catch((e) => setPushStatus(e?.message ?? 'Failed to enable'))
                    }
                    disabled={push.isEnabling}
                  >
                    {push.isEnabling ? '...' : 'Enable'}
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {!push.supported ? 'Not supported in this browser.' : !push.vapidConfigured ? 'Server not configured (VAPID key).' : ''}
              </p>
            )}
          </div>
          {pushStatus && (
            <p
              className={cn(
                'text-sm px-3 py-2 rounded-lg',
                pushStatus.includes('Failed') ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'
              )}
            >
              {pushStatus}
            </p>
          )}
        </div>
      </section>
      )}

      {/* Prayer times location + prayer reminders (kept together — both configure the same feature) */}
      <section id="settings-prayer" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Prayer times</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Prayer times on the dashboard and Habits use this place. The line below is what you see in the app (city name, not coordinates).
          </p>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex items-start gap-2 text-sm min-w-0">
            <MapPin className="shrink-0 mt-0.5 text-muted-foreground" size={18} />
            <div className="min-w-0">
              <p className="font-medium text-foreground">Current place</p>
              <p className="text-muted-foreground break-words">{prayerLocationLabel}</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Set location</p>
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="radio"
                name="prayer-location-mode"
                className="rounded border-border"
                checked={prayerLocationMode === 'device'}
                onChange={() => {
                  setPrayerLocationMode('device');
                  setPrayerGeoError(null);
                }}
              />
              Use device location (GPS)
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="radio"
                name="prayer-location-mode"
                className="rounded border-border"
                checked={prayerLocationMode === 'city'}
                onChange={() => {
                  setPrayerLocationMode('city');
                  setPrayerGeoError(null);
                }}
              />
              Search for a city
            </label>
          </div>

          {prayerLocationMode === 'device' && (
            <div className="space-y-2 rounded-lg border border-border bg-secondary/20 p-3">
              <p className="text-sm text-muted-foreground">
                Your browser will ask for permission. Coordinates are saved on this device and turned into a city name when possible.
              </p>
              <Button type="button" onClick={handlePrayerDeviceLocation} disabled={prayerGeoLoading}>
                {prayerGeoLoading ? (
                  <>
                    <Spinner size="sm" decorative className="me-2 inline" />
                    Getting location…
                  </>
                ) : (
                  'Update from device'
                )}
              </Button>
              {prayerGeoError ? <p className="text-sm text-red-400">{prayerGeoError}</p> : null}
            </div>
          )}

          {prayerLocationMode === 'city' && (
            <div className="space-y-2 rounded-lg border border-border bg-secondary/20 p-3">
              <Input
                label="City"
                value={prayerCityQuery}
                onChange={(e) => setPrayerCityQuery(e.target.value)}
                placeholder="e.g. Cairo, Istanbul, London"
              />
              <div className="flex items-center gap-2 text-xs text-muted-foreground min-h-[1rem]">
                {prayerCityLoading ? (
                  <>
                    <Spinner size="xs" decorative />
                    Searching…
                  </>
                ) : null}
              </div>
              {prayerCityHits.length > 0 && (
                <ul className="max-h-48 overflow-y-auto rounded-lg border border-border divide-y divide-border bg-background">
                  {prayerCityHits.map((hit, i) => (
                    <li key={`${hit.lat}-${hit.lng}-${i}`}>
                      <button
                        type="button"
                        className="w-full text-start px-3 py-2.5 text-sm hover:bg-secondary/80 transition-colors"
                        onClick={() => {
                          setPrayerLocation(hit.lat, hit.lng, hit.label);
                          setPrayerCityQuery('');
                          setPrayerCityHits([]);
                        }}
                      >
                        {hit.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Prayer reminders (the APK has this switch in its Notifications section) */}
          {!androidNotifications && (
          <SettingsRow
            icon={<Bell size={20} className="text-muted-foreground" />}
            title="Prayer reminders"
            description={
              <>
                Get notified at each prayer time (Fajr, Dhuhr, Asr, Maghrib, Isha). Enable push in Notifications first,
                then turn on here. Choose which prayers and quiet hours in <Link to="/habits" className="text-primary underline">Habits</Link>.
              </>
            }
            control={
              push.supported && push.vapidConfigured && push.isEnabled ? (
                prayerNotif.isLoading ? (
                  <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner size="xs" decorative />
                    <span>Loading...</span>
                  </span>
                ) : prayerNotif.prayerHabitsCount === 0 ? (
                  <Link to="/habits">
                    <Button variant="outline">Set up in Habits</Button>
                  </Link>
                ) : prayerNotif.allEnabled ? (
                  <Button
                    variant="outline"
                    onClick={() => prayerNotif.setAllEnabled(false)}
                    disabled={prayerNotif.isUpdating}
                  >
                    {prayerNotif.isUpdating ? '...' : 'Turn off'}
                  </Button>
                ) : (
                  <Button
                    onClick={() => prayerNotif.setAllEnabled(true)}
                    disabled={prayerNotif.isUpdating}
                  >
                    {prayerNotif.isUpdating ? '...' : 'Turn on'}
                  </Button>
                )
              ) : (
                <p className="text-sm text-muted-foreground text-end max-w-[12rem]">Enable push in Notifications first.</p>
              )
            }
          />
          )}
        </div>
      </section>

      {/* Archived habits management */}
      <section id="settings-habits" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Archived Habits</h2>
          <p className="text-sm text-muted-foreground mt-1">Restore habits hidden from the Habits page.</p>
        </div>
        <div className="p-4 space-y-2">
          {archivedHabits.length === 0 ? (
            <p className="text-sm text-muted-foreground">No archived habits.</p>
          ) : (
            archivedHabits.map((habit) => (
              <div key={habit.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="min-w-0">
                  <p className="font-medium truncate">{habit.title}</p>
                  <p className="text-xs text-muted-foreground">{habit.frequency} · {habit.target_count}x</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => unarchiveHabit.mutate(habit.id)}
                  disabled={unarchiveHabit.isPending}
                >
                  Restore
                </Button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Goals & Report Targets — batched: typed numbers only commit when you press Save */}
      <section id="settings-goals" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Goals & Report Targets</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Targets used to calculate your composite weekly and monthly report scores. Edit the numbers below, then Save.
          </p>
        </div>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Sleep Target (hours)
              </label>
              <Input
                type="number"
                min={1}
                max={24}
                aria-label="Sleep target (hours)"
                value={targetDraft.sleep}
                onChange={(e) => setTargetDraft((d) => ({ ...d, sleep: Number(e.target.value) || 0 }))}
              />
              {reportAutopilotEnabled && (
                <span className="text-caption text-yellow-500 font-medium block mt-1">
                  Current active: {reportSleepTargetCurrent}h
                </span>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Screen Time Limit (hours)
              </label>
              <Input
                type="number"
                min={1}
                max={24}
                aria-label="Screen time limit (hours)"
                value={targetDraft.screen}
                onChange={(e) => setTargetDraft((d) => ({ ...d, screen: Number(e.target.value) || 0 }))}
              />
              {reportAutopilotEnabled && (
                <span className="text-caption text-yellow-500 font-medium block mt-1">
                  Current active: {reportScreenTargetCurrent}h
                </span>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Habits Target (%)
              </label>
              <Input
                type="number"
                min={1}
                max={100}
                aria-label="Habits target (percent)"
                value={targetDraft.habits}
                onChange={(e) => setTargetDraft((d) => ({ ...d, habits: Number(e.target.value) || 0 }))}
              />
              {reportAutopilotEnabled && (
                <span className="text-caption text-yellow-500 font-medium block mt-1">
                  Current active: {reportHabitsTargetCurrent}%
                </span>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Daily Tasks Target
              </label>
              <Input
                type="number"
                min={1}
                max={100}
                aria-label="Daily tasks target"
                value={targetDraft.tasks}
                onChange={(e) => setTargetDraft((d) => ({ ...d, tasks: Number(e.target.value) || 0 }))}
              />
            </div>
          </div>

          {/* Save / discard bar for the drafted numbers above — only shown once something changed */}
          {targetsDirty ? (
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border animate-in fade-in slide-in-from-bottom-1 duration-200">
              <span className="text-xs text-muted-foreground me-auto">Unsaved changes</span>
              <Button variant="outline" size="sm" onClick={handleDiscardTargets}>
                Discard
              </Button>
              <Button size="sm" onClick={handleSaveTargets}>
                Save changes
              </Button>
            </div>
          ) : targetsSaved ? (
            <div className="flex items-center justify-end gap-1.5 pt-3 border-t border-border text-xs text-primary font-medium animate-in fade-in duration-200">
              <Check size={14} /> Saved
            </div>
          ) : null}

          {/* Autopilot Targets Option — instant toggle, it doesn't need a draft/save step */}
          <div className="pt-4 border-t border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-primary">Target Autopilot</span>
                <span className="text-caption bg-primary/10 text-primary px-1.5 py-0.5 rounded font-bold">Smart Adjust</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 max-w-xl">
                When enabled, sleep, screen time, and habit targets will automatically adapt every Saturday to match your actual routine (adjusting halfway between your current target and actual performance) to keep goals realistic and progressive.
              </p>
            </div>
            <ToggleSwitch checked={reportAutopilotEnabled} onChange={handleToggleAutopilot} label="Target autopilot" />
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section id="settings-privacy" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Privacy & analytics</h2>
        </div>
        <div className="p-4 space-y-4">
          <SettingsRow
            icon={<Shield size={20} className="text-muted-foreground" />}
            title="Privacy Mode"
            description="Blur sensitive data like numbers and amounts"
            control={<ToggleSwitch checked={privacyMode} onChange={togglePrivacyMode} label="Privacy mode" />}
            divider={false}
          />
          <SettingsRow
            icon={<Info size={20} className="text-muted-foreground" />}
            title="Analytics tips"
            description="Show explanations for each Analytics section"
            control={<ToggleSwitch checked={analyticsShowTips} onChange={() => setAnalyticsShowTips(!analyticsShowTips)} label="Analytics tips" />}
          />
          <SettingsRow
            icon={<Info size={20} className="text-muted-foreground" />}
            title={showWrappedReport ? "Wrap Report: Always Show" : "Wrap Report: Scheduled"}
            description={
              showWrappedReport
                ? "Show wrap report even if it's not Saturday or the last day of the month"
                : "Show only on the last 2 days of the week (Sat-Sun) or the last 3 days of the month"
            }
            control={<ToggleSwitch checked={showWrappedReport} onChange={() => setShowWrappedReport(!showWrappedReport)} label="Wrapped report" />}
          />
        </div>
      </section>

      {/* Data Management */}
      <section id="settings-data" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Data Management</h2>
        </div>
        <div className="p-4 space-y-4">
          {/* Quran Offline Storage Downloader */}
          <QuranOfflineDownloader />

          {/* Auto-download Quran audio */}
          {(() => {
            const iosWebUnavailable = isIosWebAutoDownloadUnavailable();
            return (
              <div className="space-y-1.5">
                <SettingsRow
                  icon={<Download size={20} />}
                  title="Auto-download Quran audio"
                  description="Save the surah you play on Wi-Fi for offline listening"
                  control={
                    <ToggleSwitch
                      checked={!iosWebUnavailable && quranAutoDownloadAudio}
                      disabled={iosWebUnavailable}
                      onChange={() => {
                        if (!iosWebUnavailable) setQuranAutoDownloadAudio(!quranAutoDownloadAudio);
                      }}
                      label="Auto-download Quran audio"
                    />
                  }
                />
                {iosWebUnavailable && (
                  <p className="text-xs text-muted-foreground ps-8">
                    Unavailable on iOS web/PWA because network type cannot be detected. Download manually in the player or use the native app.
                  </p>
                )}
              </div>
            );
          })()}

          {/* Export */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-3">
              <Download size={20} />
              <div>
                <p className="font-medium">Export Data</p>
                <p className="text-sm text-muted-foreground">Download all your data as JSON</p>
              </div>
            </div>
            <Button variant="outline" onClick={handleExport}>
              Export
            </Button>
          </div>

          {exportStatus && (
            <p className={cn(
              "text-sm px-3 py-2 rounded-lg",
              exportStatus.includes('success') ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
            )}>
              {exportStatus}
            </p>
          )}

          {/* Import */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Upload size={20} />
              <div>
                <p className="font-medium">Import Data</p>
                <p className="text-sm text-muted-foreground">Restore from a backup file</p>
              </div>
            </div>
            <Button variant="outline" onClick={handleImport}>
              Import
            </Button>
          </div>

          {importStatus && (
            <p className={cn(
              "text-sm px-3 py-2 rounded-lg",
              importStatus.includes('success') ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
            )}>
              {importStatus}
            </p>
          )}

          {/* Reset */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <RefreshCw size={20} />
              <div>
                <p className="font-medium">Reset to Demo Data</p>
                <p className="text-sm text-muted-foreground">Clear all data and restore sample content</p>
              </div>
            </div>
            <Button variant="outline" onClick={handleReset}>
              Reset
            </Button>
          </div>

          {/* Clear All */}
          <div className="flex items-center justify-between pt-4 border-t border-border">
            <div className="flex items-center gap-3">
              <Trash2 size={20} className="text-destructive" />
              <div>
                <p className="font-medium text-destructive">Delete All Data</p>
                <p className="text-sm text-muted-foreground">Permanently remove all your data</p>
              </div>
            </div>
            <Button variant="destructive" onClick={handleClearAll}>
              Delete
            </Button>
          </div>
        </div>
      </section>

      {/* Browser Extension */}
      {!isApk && <section id="settings-extension" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Puzzle size={18} className="text-primary" />
            <h2 className="font-semibold">Browser Companion Extension</h2>
          </div>
          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">Manifest V3</span>
        </div>
        <div className="p-4 space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Clip websites directly to your notes (defaults to <strong>"Projects I wanna try"</strong>), run AI summarization with custom prompts & append/replace toggles, track screentime at the top, and manage today's tasks and habits straight from your browser toolbar.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="p-3 rounded-lg border border-border/70 bg-background/50 space-y-1.5">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Sparkles size={14} className="text-primary" />
                <span>Web Clipper & AI Note Organizer</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Clip title, URL, snippets or full articles with 1-click AI summarizer and custom prompt instructions.
              </p>
            </div>
            <div className="p-3 rounded-lg border border-border/70 bg-background/50 space-y-1.5">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Check size={14} className="text-emerald-500" />
                <span>Today's Actions & Screentime</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Quickly add tasks, check off pending items, toggle daily habits, and monitor active screentime.
              </p>
            </div>
          </div>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/ghassanelgendy/lifeOS/releases/latest/download/lifeOS-extension.zip"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Download size={14} />
              Download Extension (.zip)
            </a>
            <div className="text-xs text-muted-foreground bg-muted/60 px-3 py-2 rounded-md font-mono select-all">
              Load Unpacked Path: <strong>extension/</strong>
            </div>
            <span className="text-xs text-muted-foreground">
              (Download the zip, unzip it, then go to <code>chrome://extensions</code> → Enable <em>Developer mode</em> → Click <em>Load unpacked</em> and select the unzipped folder)
            </span>
          </div>
        </div>
      </section>}

      {/* Help & Docs */}
      <section id="settings-help" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Help & Documentation</h2>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-medium flex items-center gap-2">
                <HelpCircle size={18} className="text-primary" />
                <span>lifeOS User Guide & Wiki</span>
              </p>
              <p className="text-sm text-muted-foreground max-w-xl">
                Need help getting started or understanding how lifeOS works? Browse the full documentation, product specifications, and system codebase guide.
              </p>
            </div>
            <Link to="/wiki" className="shrink-0">
              <Button className="gap-2">
                <BookOpen size={16} />
                Open Wiki
              </Button>
            </Link>
          </div>
          <div className="pt-4 border-t border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-medium flex items-center gap-2">
                <Sparkles size={18} className="text-primary" />
                <span>Interactive Feature Tour</span>
              </p>
              <p className="text-sm text-muted-foreground max-w-xl">
                Revisit the introductory guidance tour explaining your lifeOS Assistant avatar, timeline, widgets, and key navigation modules.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="outline"
                onClick={() => {
                  useUIStore.getState().restartOnboarding();
                  navigate('/dashboard');
                }}
                className="gap-2"
              >
                <Sparkles size={15} />
                Re-run Setup Wizard
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  useUIStore.getState().restartTour();
                  navigate('/dashboard');
                }}
                className="gap-2"
              >
                <RotateCcw size={15} />
                Replay Tour Now
              </Button>
            </div>
          </div>
          <div className="pt-4 border-t border-border/50">
            <p className="text-xs font-semibold text-muted-foreground mb-2">Popular Articles</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Link to="/wiki/vision-strategy" className="text-xs text-primary hover:underline flex items-center gap-1">
                <ChevronRight size={12} /> Vision, Principles & Roadmap
              </Link>
              <Link to="/wiki/system-architecture" className="text-xs text-primary hover:underline flex items-center gap-1">
                <ChevronRight size={12} /> System Architecture & Tech Stack
              </Link>
              <Link to="/wiki/database-schema" className="text-xs text-primary hover:underline flex items-center gap-1">
                <ChevronRight size={12} /> Database Schema & Data Models
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* About */}
      <section id="settings-about" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">About</h2>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-3">
            <Info size={20} />
            <div>
              <p className="font-medium">LifeOS</p>
              <p className="text-sm text-muted-foreground">Version {packageJson.version}</p>
            </div>
          </div>
          <CheckForUpdatesButton />
          <p className="text-sm text-muted-foreground">
            A unified, privacy-conscious operating system for tracking your habits, routines, schedule, and productivity.
            Synchronized securely to your account with local offline support.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/40">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Database size={14} />
              <span>Cloud sync &amp; local offline cache</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                useUIStore.getState().restartTour();
                navigate('/dashboard');
              }}
              className="text-xs"
            >
              Restart Feature Tour
            </Button>
          </div>
        </div>
      </section>
      {isSimpleMode && (
        <div className="rounded-xl border border-dashed border-border bg-secondary/20 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">Need AI keys, notifications, bank accounts, or backups?</p>
            <p className="text-xs text-muted-foreground">Switch to All Settings to access all 16 configuration sections.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setSettingsComplexityMode('advanced')}>
            Show All Settings
          </Button>
        </div>
      )}
        </div>
      </div>

      <ConfirmSheet
        isOpen={confirmAction === 'reset'}
        title="Reset to Demo Data"
        message="This will delete ALL your data and restore default sample data. This action cannot be undone."
        confirmLabel="Reset"
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          await resetDatabase();
          window.location.reload();
        }}
      />
      <ConfirmSheet
        isOpen={confirmAction === 'clear'}
        title="Delete All Data"
        message="This will permanently delete ALL your data. This action cannot be undone."
        confirmLabel="Delete"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          dbUtils.clearAll();
          window.location.reload();
        }}
      />
    </div>
  );
}
