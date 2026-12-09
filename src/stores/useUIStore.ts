import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AppLanguage } from '../lib/i18n/types';

import { ANDROID_PRIMARY_HREFS } from '../lib/androidNav';
import type { TransferOverride } from '../lib/finance/ledger';
import type { AppFontFamily } from '../lib/appFont';

function withEntry<T>(record: Record<string, T>, key: string, value: T | null): Record<string, T> {
  const next = { ...record };
  if (value === null) delete next[key];
  else next[key] = value;
  return next;
}

export function mergeOverrideMaps(
  local: Record<string, string>,
  remote: Record<string, string>,
): Record<string, string> {
  return { ...local, ...remote };
}

// Default mobile nav items (5 max)
export const DEFAULT_MOBILE_NAV = ['/dashboard', '/tasks', '/focus', '/habits', '/calendar'];
// Default pinned items for the iOS drawer's horizontal icon-only row (4 max)
export const DEFAULT_PINNED_NAV = ['/habits', '/screentime', '/quran', '/azkar'];
export const DEFAULT_DESKTOP_NAV = [
  '/dashboard',
  '/tasks',
  '/quran',
  '/azkar',
  '/weekly-planner',
  '/focus',
  '/habits',
  '/points',
  '/calendar',
  '/notes',
  '/health',
  '/screentime',
  '/sleep',
  '/analytics',
  '/finance',
];

// Dashboard widget ids (default order)
export const DASHBOARD_WIDGET_IDS = ['prayer', 'stats', 'overdue', 'events', 'quickstats', 'habits'] as const;
export type DashboardWidgetId = (typeof DASHBOARD_WIDGET_IDS)[number];
export const SLEEP_WIDGET_IDS = ['score', 'sessions', 'timeline', 'metrics', 'weekly'] as const;
export type SleepWidgetId = (typeof SLEEP_WIDGET_IDS)[number];
export const HABITS_WIDGET_IDS = ['stats', 'prayer', 'weekly', 'today'] as const;
export type HabitsWidgetId = (typeof HABITS_WIDGET_IDS)[number];
export const PAGE_WIDGET_DEFAULTS: Record<string, string[]> = {
  dashboard: [...DASHBOARD_WIDGET_IDS],
  sleep: [...SLEEP_WIDGET_IDS],
  habits: [...HABITS_WIDGET_IDS],
};

// Accent color themes (used for primary, ring, accents)
export const ACCENT_THEMES = ['zinc', 'blue', 'green', 'violet', 'rose', 'amber'] as const;
export type AccentTheme = (typeof ACCENT_THEMES)[number];
export const ACCENT_THEME_LABELS: Record<AccentTheme, string> = {
  zinc: 'Zinc',
  blue: 'Blue',
  green: 'Green',
  violet: 'Violet',
  rose: 'Rose',
  amber: 'Amber',
};

/** How prayer-time coordinates are chosen: GPS refresh vs city search. */
export type PrayerLocationMode = 'device' | 'city';

/** Dashboard decision horizon (default landing layout for Home). */
export const DASHBOARD_MODES = ['quick_view', 'strategic', 'annual_review'] as const;
export type DashboardMode = (typeof DASHBOARD_MODES)[number];
export const DEFAULT_DASHBOARD_MODE: DashboardMode = 'quick_view';

export function isDashboardMode(v: string): v is DashboardMode {
  return (DASHBOARD_MODES as readonly string[]).includes(v);
}

export const DASHBOARD_MODE_LABELS: Record<DashboardMode, string> = {
  quick_view: 'Quick View',
  strategic: 'Strategic',
  annual_review: 'Annual Review',
};

export type StrategicHorizonDays = 30 | 90 | 180;

export interface OnboardingProfileMeta {
  focusAreas: string[];
  workflowStyle: string;
  tailoredChecklistKeys?: string[];
  profileLabel?: string;
  source?: 'ai' | 'deterministic';
}

interface UIState {
  // Sidebar
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  // Mobile drawer (slide from left, e.g. on Tasks swipe-from-left)
  isMobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;

  // Modals
  activeModal: string | null;
  modalData: unknown;
  openModal: (modalId: string, data?: unknown) => void;
  closeModal: () => void;

  // Privacy Mode
  privacyMode: boolean;
  togglePrivacyMode: () => void;

  // Analytics
  analyticsShowTips: boolean;
  setAnalyticsShowTips: (show: boolean) => void;
  showWrappedReport: boolean;
  setShowWrappedReport: (show: boolean) => void;

  /** Habits page: prayer tracking block starts expanded (true) or collapsed (false) */
  habitsPrayerDefaultExpanded: boolean;
  setHabitsPrayerDefaultExpanded: (expanded: boolean) => void;

  /** Prayer times: lat/lng + human label (city, country). */
  prayerLocationMode: PrayerLocationMode;
  setPrayerLocationMode: (mode: PrayerLocationMode) => void;
  prayerLatitude: number;
  prayerLongitude: number;
  prayerLocationLabel: string;
  setPrayerLocation: (lat: number, lng: number, label: string) => void;

  // Theme (matches system/iOS by default)
  theme: 'system' | 'dark' | 'light';
  setTheme: (theme: 'system' | 'dark' | 'light') => void;
  /** Whole-app interface language: English, Modern Standard Arabic, or Egyptian Arabic. */
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
  accentTheme: AccentTheme;
  setAccentTheme: (accent: AccentTheme) => void;
  /** Android app: text size in percent and typeface, applied to the whole app. */
  appFontScale: number;
  setAppFontScale: (percent: number) => void;
  appFontFamily: AppFontFamily;
  setAppFontFamily: (family: AppFontFamily) => void;
  /** 'pake' is the saved value for the Windows desktop style. */
  platformUIOverride: 'auto' | 'web' | 'pake' | 'linux';
  setPlatformUIOverride: (override: 'auto' | 'web' | 'pake' | 'linux') => void;
  showSystemTray: boolean;
  setShowSystemTray: (show: boolean) => void;
  /** Web/desktop only: the bottom bar reading "Made with ❤️ by Ghassan" + GitHub link + sync status. */
  showAppFooter: boolean;
  setShowAppFooter: (show: boolean) => void;
  /** Show the "added at" time on task rows. Off by default. */
  showTaskCreatedTime: boolean;
  setShowTaskCreatedTime: (show: boolean) => void;
  /** Per-device (not synced): auto-download the currently playing Quran surah audio on Wi-Fi. Off by default. */
  quranAutoDownloadAudio: boolean;
  setQuranAutoDownloadAudio: (enabled: boolean) => void;

  // Mobile Navigation Customization
  mobileNavItems: string[];
  setMobileNavItems: (items: string[]) => void;
  /** Android app: the four navigation bar destinations, in order. */
  androidNavItems: string[];
  setAndroidNavItems: (items: string[]) => void;
  /** `bank|digits` → the digits of the account it belongs to (its own digits: keep it separate). */
  financeAccountLinks: Record<string, string>;
  setFinanceAccountLink: (key: string, target: string | null) => void;
  /** Transaction id → the user's say on whether it is a transfer between their own accounts. */
  financeTransferOverrides: Record<string, TransferOverride>;
  setFinanceTransferOverride: (id: string, value: TransferOverride | null) => void;
  appCategoryOverrides: Record<string, string>;
  setAppCategoryOverride: (keys: string[], value: string | null) => void;
  /** Dates (`yyyy-MM-dd`, sorted, unique) where the user skipped a workout, sliding later days forward. */
  skippedWorkoutDays: string[];
  skipWorkoutDay: (date: string) => void;
  unskipWorkoutDay: (date: string) => void;
  clearSkippedWorkoutDays: () => void;
  /** Dates (`yyyy-MM-dd`, sorted, unique) marked as one-off off days, sliding later days forward. */
  offWorkoutDays: string[];
  addOffWorkoutDay: (date: string) => void;
  removeOffWorkoutDay: (date: string) => void;
  clearOffWorkoutDays: () => void;
  setWorkoutScheduleShifts: (skipped: string[], offDays: string[]) => void;
  /** Items pinned to the horizontal icon-only row at the top of the iOS drawer (4 max). */
  pinnedNavItems: string[];
  setPinnedNavItems: (items: string[]) => void;
  desktopNavOrder: string[];
  desktopNavVisible: Record<string, boolean>;
  setDesktopNavOrder: (order: string[]) => void;
  setDesktopNavVisible: (visible: Record<string, boolean>) => void;
  toggleDesktopNavItem: (href: string) => void;
  moveDesktopNavItem: (href: string, direction: 'up' | 'down') => void;
  resetDesktopNavItems: () => void;

  // Dashboard: widget order and visibility
  dashboardWidgetOrder: string[];
  dashboardWidgetVisible: Record<string, boolean>;
  setDashboardWidgetOrder: (order: string[]) => void;
  setDashboardWidgetVisible: (visible: Record<string, boolean>) => void;
  toggleDashboardWidget: (id: string) => void;
  moveDashboardWidget: (id: string, direction: 'up' | 'down') => void;

  /** Which dashboard layout Home uses (persisted). */
  dashboardMode: DashboardMode;
  setDashboardMode: (mode: DashboardMode) => void;
  /** Advance to next mode (for settings double-click). */
  cycleDashboardMode: () => void;
  /** Strategic mode chart range (persisted). */
  strategicHorizonDays: StrategicHorizonDays;
  setStrategicHorizonDays: (days: StrategicHorizonDays) => void;
  annualReviewNotesByYear: Record<string, string>;
  setAnnualReviewNotesForYear: (year: string, note: string) => void;

  // Default pages
  defaultTab: string; // e.g. 'dashboard', 'tasks', 'finance', 'screentime'
  setDefaultTab: (tab: string) => void;
  /** Default Tasks view: smart list id ('today'|'week'|'upcoming'|'all'|'completed') or custom list uuid */
  defaultTaskView: string | null;
  setDefaultTaskView: (id: string | null) => void;
  defaultTaskListId: string | null;
  setDefaultTaskListId: (id: string | null) => void;
  calendarShowTasks: boolean;
  calendarShowHijri: boolean;
  calendarHijriOffset: number;
  setCalendarShowTasks: (show: boolean) => void;
  setCalendarShowHijri: (calendarShowHijri: boolean) => void;
  setCalendarHijriOffset: (calendarHijriOffset: number) => void;
  tasksUseModalForCreate: boolean;
  setTasksUseModalForCreate: (enabled: boolean) => void;

  // Page widgets (all pages customization foundation)
  pageWidgetOrder: Record<string, string[]>;
  pageWidgetVisible: Record<string, Record<string, boolean>>;
  setPageWidgetOrder: (page: string, order: string[]) => void;
  setPageWidgetVisible: (page: string, visible: Record<string, boolean>) => void;
  togglePageWidget: (page: string, id: string) => void;
  movePageWidget: (page: string, id: string, direction: 'up' | 'down') => void;
  resetPageWidgets: (page: string) => void;

  // Wrap Notifications & Tracking
  lastViewedWeeklyWrap: string | null;
  lastViewedMonthlyWrap: string | null;
  lastViewedYearlyWrap: string | null;
  lastNotifiedWeeklyWrap: string | null;
  lastNotifiedMonthlyWrap: string | null;
  setLastViewedWeeklyWrap: (key: string | null) => void;
  setLastViewedMonthlyWrap: (key: string | null) => void;
  setLastViewedYearlyWrap: (key: string | null) => void;
  setLastNotifiedWeeklyWrap: (key: string | null) => void;
  setLastNotifiedMonthlyWrap: (key: string | null) => void;

  // Report targets
  reportSleepTarget: number;
  reportScreenTarget: number;
  reportTasksTarget: number;
  reportHabitsTarget: number;
  reportAutopilotEnabled: boolean;
  reportSleepTargetCurrent: number;
  reportScreenTargetCurrent: number;
  reportHabitsTargetCurrent: number;
  reportSleepTargetPrevious: number;
  reportScreenTargetPrevious: number;
  reportHabitsTargetPrevious: number;
  lastAutopilotAdjustedWeek: string | null;
  setReportSleepTarget: (hours: number) => void;
  setReportScreenTarget: (hours: number) => void;
  setReportTasksTarget: (tasks: number) => void;
  setReportHabitsTarget: (pct: number) => void;
  setReportAutopilotEnabled: (enabled: boolean) => void;
  setReportSleepTargetCurrent: (hours: number) => void;
  setReportScreenTargetCurrent: (hours: number) => void;
  setReportHabitsTargetCurrent: (pct: number) => void;
  setReportSleepTargetPrevious: (hours: number) => void;
  setReportScreenTargetPrevious: (hours: number) => void;
  setReportHabitsTargetPrevious: (pct: number) => void;
  setLastAutopilotAdjustedWeek: (key: string | null) => void;

  // AI Configuration Settings
  aiEnabled: boolean;
  aiApiKey: string;
  aiBaseUrl: string;
  aiModel: string;
  aiBynaraApiKey: string;
  aiDahlApiKey: string;
  aiGroqApiKey: string;
  aiFallbackEnabled: boolean;
  aiActiveModel: string;
  /** Opt-in (default off) for the server-side cron job that auto-organizes Brain Dump notes with AI. */
  brainDumpAutoOrganizeEnabled: boolean;
  /** Whether the user has completed or dismissed the introductory React Joyride tour */
  hasCompletedTour: boolean;
  setTourCompleted: (completed: boolean) => void;
  /** Transient flag controlling whether the opt-in tour overlay is currently open */
  isTourOpen: boolean;
  setTourOpen: (open: boolean) => void;
  /** Counter or token to force restart the tour even if previously completed */
  tourSessionKey: number;
  restartTour: () => void;
  /** First-time personalized setup wizard completion */
  hasCompletedOnboarding: boolean;
  setOnboardingCompleted: (completed: boolean) => void;
  restartOnboarding: () => void;
  /** Whether the user dismissed the Dashboard Getting Started checklist */
  hasDismissedGettingStarted: boolean;
  setDismissedGettingStarted: (dismissed: boolean) => void;
  /** Metadata saved by the personalized onboarding recommender */
  onboardingProfile: OnboardingProfileMeta | null;
  setOnboardingProfile: (profile: OnboardingProfileMeta | null) => void;
  /** Non-data milestone flags for the Getting Started checklist */
  onboardingChecklistExtras: Record<string, boolean>;
  markOnboardingStepDone: (key: string, done?: boolean) => void;
  /** Transient gate: true once initial user_app_settings load has settled (or offline) */
  isRemoteUiSettingsReady: boolean;
  setRemoteUiSettingsReady: (ready: boolean) => void;
  /** Settings page complexity mode: simple shows essentials, advanced shows all 16+ sections */
  settingsComplexityMode: 'simple' | 'advanced';
  setSettingsComplexityMode: (mode: 'simple' | 'advanced') => void;
  setAiEnabled: (enabled: boolean) => void;
  setAiApiKey: (key: string) => void;
  setAiBaseUrl: (url: string) => void;
  setAiModel: (model: string) => void;
  setAiBynaraApiKey: (key: string) => void;
  setAiDahlApiKey: (key: string) => void;
  setAiGroqApiKey: (key: string) => void;
  setAiFallbackEnabled: (enabled: boolean) => void;
  setAiActiveModel: (model: string) => void;
  setBrainDumpAutoOrganizeEnabled: (enabled: boolean) => void;
}

/** Serializable UI preferences (localStorage + Supabase). */
export type PersistedUiSlice = {
  isSidebarCollapsed: boolean;
  privacyMode: boolean;
  analyticsShowTips: boolean;
  showWrappedReport: boolean;
  habitsPrayerDefaultExpanded: boolean;
  prayerLocationMode: PrayerLocationMode;
  prayerLatitude: number;
  prayerLongitude: number;
  prayerLocationLabel: string;
  theme: 'system' | 'dark' | 'light';
  language: AppLanguage;
  accentTheme: AccentTheme;
  appFontScale: number;
  appFontFamily: AppFontFamily;
  platformUIOverride: 'auto' | 'web' | 'pake' | 'linux';
  showSystemTray: boolean;
  showAppFooter: boolean;
  showTaskCreatedTime: boolean;
  mobileNavItems: string[];
  androidNavItems: string[];
  financeAccountLinks: Record<string, string>;
  financeTransferOverrides: Record<string, TransferOverride>;
  appCategoryOverrides: Record<string, string>;
  skippedWorkoutDays: string[];
  offWorkoutDays: string[];
  pinnedNavItems: string[];
  desktopNavOrder: string[];
  desktopNavVisible: Record<string, boolean>;
  dashboardWidgetOrder: string[];
  dashboardWidgetVisible: Record<string, boolean>;
  defaultTab: string;
  defaultTaskView: string | null;
  defaultTaskListId: string | null;
  calendarShowTasks: boolean;
  calendarShowHijri: boolean;
  calendarHijriOffset: number;
  tasksUseModalForCreate: boolean;
  pageWidgetOrder: Record<string, string[]>;
  pageWidgetVisible: Record<string, Record<string, boolean>>;
  dashboardMode: DashboardMode;
  strategicHorizonDays: StrategicHorizonDays;
  /** Year -> reflection draft for Annual Review (persisted). */
  annualReviewNotesByYear: Record<string, string>;
  lastViewedWeeklyWrap: string | null;
  lastViewedMonthlyWrap: string | null;
  lastViewedYearlyWrap: string | null;
  lastNotifiedWeeklyWrap: string | null;
  lastNotifiedMonthlyWrap: string | null;
  reportSleepTarget: number;
  reportScreenTarget: number;
  reportTasksTarget: number;
  reportHabitsTarget: number;
  reportAutopilotEnabled: boolean;
  reportSleepTargetCurrent: number;
  reportScreenTargetCurrent: number;
  reportHabitsTargetCurrent: number;
  reportSleepTargetPrevious: number;
  reportScreenTargetPrevious: number;
  reportHabitsTargetPrevious: number;
  lastAutopilotAdjustedWeek: string | null;
  
  // AI persisted slice keys
  aiEnabled: boolean;
  aiApiKey: string;
  aiBaseUrl: string;
  aiModel: string;
  aiBynaraApiKey: string;
  aiDahlApiKey: string;
  aiGroqApiKey: string;
  aiFallbackEnabled: boolean;
  aiActiveModel: string;
  brainDumpAutoOrganizeEnabled: boolean;
  settingsComplexityMode: 'simple' | 'advanced';
  hasCompletedTour: boolean;
  hasCompletedOnboarding: boolean;
  hasDismissedGettingStarted: boolean;
  onboardingProfile: OnboardingProfileMeta | null;
  onboardingChecklistExtras: Record<string, boolean>;
};

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      // Sidebar
      isSidebarCollapsed: true,
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),
      isMobileSidebarOpen: false,
      setMobileSidebarOpen: (open) => set({ isMobileSidebarOpen: open }),

      // Modals
      activeModal: null,
      modalData: null,
      openModal: (modalId, data = null) => set({ activeModal: modalId, modalData: data }),
      closeModal: () => set({ activeModal: null, modalData: null }),

      // Privacy Mode
      privacyMode: false,
      togglePrivacyMode: () => set((state) => ({ privacyMode: !state.privacyMode })),

      // Analytics
      analyticsShowTips: true,
      setAnalyticsShowTips: (show: boolean) => set({ analyticsShowTips: show }),
      showWrappedReport: true,
      setShowWrappedReport: (show: boolean) => set({ showWrappedReport: show }),

      // Wrap Notifications & Tracking
      lastViewedWeeklyWrap: null,
      lastViewedMonthlyWrap: null,
      lastViewedYearlyWrap: null,
      lastNotifiedWeeklyWrap: null,
      lastNotifiedMonthlyWrap: null,
      setLastViewedWeeklyWrap: (key) => set({ lastViewedWeeklyWrap: key }),
      setLastViewedMonthlyWrap: (key) => set({ lastViewedMonthlyWrap: key }),
      setLastViewedYearlyWrap: (key) => set({ lastViewedYearlyWrap: key }),
      setLastNotifiedWeeklyWrap: (key) => set({ lastNotifiedWeeklyWrap: key }),
      setLastNotifiedMonthlyWrap: (key) => set({ lastNotifiedMonthlyWrap: key }),

      // Report targets initial values & setters
      reportSleepTarget: 8,
      reportScreenTarget: 8,
      reportTasksTarget: 5,
      reportHabitsTarget: 100,
      reportAutopilotEnabled: false,
      reportSleepTargetCurrent: 8,
      reportScreenTargetCurrent: 8,
      reportHabitsTargetCurrent: 100,
      reportSleepTargetPrevious: 8,
      reportScreenTargetPrevious: 8,
      reportHabitsTargetPrevious: 100,
      lastAutopilotAdjustedWeek: null,
      setReportSleepTarget: (hours) => set({ reportSleepTarget: hours }),
      setReportScreenTarget: (hours) => set({ reportScreenTarget: hours }),
      setReportTasksTarget: (tasks) => set({ reportTasksTarget: tasks }),
      setReportHabitsTarget: (pct) => set({ reportHabitsTarget: pct }),
      setReportAutopilotEnabled: (enabled) => set({ reportAutopilotEnabled: enabled }),
      setReportSleepTargetCurrent: (hours) => set({ reportSleepTargetCurrent: hours }),
      setReportScreenTargetCurrent: (hours) => set({ reportScreenTargetCurrent: hours }),
      setReportHabitsTargetCurrent: (pct) => set({ reportHabitsTargetCurrent: pct }),
      setReportSleepTargetPrevious: (hours) => set({ reportSleepTargetPrevious: hours }),
      setReportScreenTargetPrevious: (hours) => set({ reportScreenTargetPrevious: hours }),
      setReportHabitsTargetPrevious: (pct) => set({ reportHabitsTargetPrevious: pct }),
      setLastAutopilotAdjustedWeek: (key) => set({ lastAutopilotAdjustedWeek: key }),

      habitsPrayerDefaultExpanded: true,
      setHabitsPrayerDefaultExpanded: (expanded: boolean) => set({ habitsPrayerDefaultExpanded: expanded }),

      prayerLocationMode: 'city',
      setPrayerLocationMode: (prayerLocationMode) => set({ prayerLocationMode }),
      prayerLatitude: 30.0444,
      prayerLongitude: 31.2357,
      prayerLocationLabel: 'Cairo, Egypt',
      setPrayerLocation: (prayerLatitude, prayerLongitude, prayerLocationLabel) =>
        set({ prayerLatitude, prayerLongitude, prayerLocationLabel }),

      // Theme
      theme: 'system',
      setTheme: (theme) => set({ theme }),
      language: 'en',
      setLanguage: (language) => set({ language }),
      accentTheme: 'zinc',
      setAccentTheme: (accentTheme) => set({ accentTheme }),
      appFontScale: 100,
      setAppFontScale: (appFontScale) => set({ appFontScale }),
      appFontFamily: 'default',
      setAppFontFamily: (appFontFamily) => set({ appFontFamily }),
      platformUIOverride: 'auto',
      setPlatformUIOverride: (platformUIOverride) => set({ platformUIOverride }),
      showSystemTray: true,
      setShowSystemTray: (showSystemTray) => set({ showSystemTray }),
      showAppFooter: false,
      setShowAppFooter: (showAppFooter) => set({ showAppFooter }),
      showTaskCreatedTime: false,
      setShowTaskCreatedTime: (showTaskCreatedTime) => set({ showTaskCreatedTime }),
      quranAutoDownloadAudio: false,
      setQuranAutoDownloadAudio: (quranAutoDownloadAudio) => set({ quranAutoDownloadAudio }),

      // Mobile Navigation
      mobileNavItems: DEFAULT_MOBILE_NAV,
      setMobileNavItems: (items) => set({ mobileNavItems: items }),
      androidNavItems: [...ANDROID_PRIMARY_HREFS],
      setAndroidNavItems: (items) => set({ androidNavItems: items }),
      financeAccountLinks: {},
      setFinanceAccountLink: (key, target) =>
        set((state) => ({ financeAccountLinks: withEntry(state.financeAccountLinks, key, target) })),
      financeTransferOverrides: {},
      setFinanceTransferOverride: (id, value) =>
        set((state) => ({ financeTransferOverrides: withEntry(state.financeTransferOverrides, id, value) })),
      appCategoryOverrides: {},
      setAppCategoryOverride: (keys, value) =>
        set((state) => ({
          appCategoryOverrides: keys.reduce(
            (acc, key) => withEntry(acc, key, value ?? ''),
            state.appCategoryOverrides,
          ),
        })),
      skippedWorkoutDays: [],
      skipWorkoutDay: (date) =>
        set((state) => ({
          skippedWorkoutDays: Array.from(new Set([...state.skippedWorkoutDays, date])).sort(),
          offWorkoutDays: state.offWorkoutDays.filter((d) => d !== date),
        })),
      unskipWorkoutDay: (date) =>
        set((state) => ({
          skippedWorkoutDays: state.skippedWorkoutDays.filter((d) => d !== date),
        })),
      clearSkippedWorkoutDays: () => set({ skippedWorkoutDays: [] }),
      offWorkoutDays: [],
      addOffWorkoutDay: (date) =>
        set((state) => ({
          offWorkoutDays: Array.from(new Set([...state.offWorkoutDays, date])).sort(),
          skippedWorkoutDays: state.skippedWorkoutDays.filter((d) => d !== date),
        })),
      removeOffWorkoutDay: (date) =>
        set((state) => ({
          offWorkoutDays: state.offWorkoutDays.filter((d) => d !== date),
        })),
      clearOffWorkoutDays: () => set({ offWorkoutDays: [] }),
      setWorkoutScheduleShifts: (skipped, offDays) =>
        set({
          skippedWorkoutDays: Array.from(new Set(skipped)).sort(),
          offWorkoutDays: Array.from(new Set(offDays.filter((d) => !skipped.includes(d)))).sort(),
        }),
      pinnedNavItems: [...DEFAULT_PINNED_NAV],
      setPinnedNavItems: (items) => set({ pinnedNavItems: items }),
      desktopNavOrder: [...DEFAULT_DESKTOP_NAV],
      desktopNavVisible: DEFAULT_DESKTOP_NAV.reduce((acc, href) => ({ ...acc, [href]: true }), {} as Record<string, boolean>),
      setDesktopNavOrder: (desktopNavOrder) => set({ desktopNavOrder }),
      setDesktopNavVisible: (desktopNavVisible) => set({ desktopNavVisible }),
      toggleDesktopNavItem: (href) =>
        set((state) => ({
          desktopNavVisible: {
            ...state.desktopNavVisible,
            [href]: !(state.desktopNavVisible[href] ?? true),
          },
        })),
      moveDesktopNavItem: (href, direction) =>
        set((state) => {
          const order = [...state.desktopNavOrder];
          const i = order.indexOf(href);
          if (i === -1) return state;
          const j = direction === 'up' ? i - 1 : i + 1;
          if (j < 0 || j >= order.length) return state;
          [order[i], order[j]] = [order[j], order[i]];
          return { desktopNavOrder: order };
        }),
      resetDesktopNavItems: () =>
        set({
          desktopNavOrder: [...DEFAULT_DESKTOP_NAV],
          desktopNavVisible: DEFAULT_DESKTOP_NAV.reduce((acc, href) => ({ ...acc, [href]: true }), {} as Record<string, boolean>),
        }),

      // Dashboard
      dashboardWidgetOrder: [...DASHBOARD_WIDGET_IDS],
      dashboardWidgetVisible: DASHBOARD_WIDGET_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {} as Record<string, boolean>),
      setDashboardWidgetOrder: (order) => set({ dashboardWidgetOrder: order }),
      setDashboardWidgetVisible: (visible) => set({ dashboardWidgetVisible: visible }),
      toggleDashboardWidget: (id) =>
        set((state) => ({
          dashboardWidgetVisible: {
            ...state.dashboardWidgetVisible,
            [id]: !state.dashboardWidgetVisible[id],
          },
          pageWidgetVisible: {
            ...state.pageWidgetVisible,
            dashboard: {
              ...(state.pageWidgetVisible.dashboard ?? {}),
              [id]: !(state.pageWidgetVisible.dashboard ?? state.dashboardWidgetVisible)[id],
            },
          },
        })),
      moveDashboardWidget: (id, direction) =>
        set((state) => {
          const order = [...state.dashboardWidgetOrder];
          const i = order.indexOf(id);
          if (i === -1) return state;
          const j = direction === 'up' ? i - 1 : i + 1;
          if (j < 0 || j >= order.length) return state;
          [order[i], order[j]] = [order[j], order[i]];
          return {
            dashboardWidgetOrder: order,
            pageWidgetOrder: {
              ...state.pageWidgetOrder,
              dashboard: order,
            },
          };
        }),

      dashboardMode: DEFAULT_DASHBOARD_MODE,
      setDashboardMode: (dashboardMode) => set({ dashboardMode }),
      cycleDashboardMode: () =>
        set((state) => {
          const i = DASHBOARD_MODES.indexOf(state.dashboardMode);
          const next = DASHBOARD_MODES[(Math.max(0, i) + 1) % DASHBOARD_MODES.length];
          return { dashboardMode: next };
        }),
      strategicHorizonDays: 90,
      setStrategicHorizonDays: (strategicHorizonDays) => set({ strategicHorizonDays }),
      annualReviewNotesByYear: {},
      setAnnualReviewNotesForYear: (year, note) =>
        set((state) => ({
          annualReviewNotesByYear: { ...state.annualReviewNotesByYear, [year]: note },
        })),

      // Default pages
      defaultTab: 'dashboard',
      setDefaultTab: (defaultTab) => set({ defaultTab }),
      defaultTaskView: null,
      setDefaultTaskView: (defaultTaskView) => set({ defaultTaskView }),
      defaultTaskListId: null,
      setDefaultTaskListId: (defaultTaskListId) => set({ defaultTaskListId }),
      calendarShowTasks: true,
      setCalendarShowTasks: (calendarShowTasks) => set({ calendarShowTasks }),
      calendarShowHijri: true,
      setCalendarShowHijri: (calendarShowHijri) => set({ calendarShowHijri }),
      /** Moon-sighting adjustment of the calendar, in days. */
      calendarHijriOffset: 0,
      setCalendarHijriOffset: (calendarHijriOffset) => set({ calendarHijriOffset }),
      tasksUseModalForCreate: false,
      setTasksUseModalForCreate: (tasksUseModalForCreate) => set({ tasksUseModalForCreate }),

      hasCompletedTour: false,
      setTourCompleted: (hasCompletedTour) => set({ hasCompletedTour }),
      isTourOpen: false,
      setTourOpen: (isTourOpen) => set({ isTourOpen }),
      tourSessionKey: 0,
      restartTour: () => set((state) => ({ isTourOpen: true, tourSessionKey: state.tourSessionKey + 1 })),
      hasCompletedOnboarding: false,
      setOnboardingCompleted: (hasCompletedOnboarding) => set({ hasCompletedOnboarding }),
      restartOnboarding: () => set({ hasCompletedOnboarding: false, hasDismissedGettingStarted: false }),
      hasDismissedGettingStarted: false,
      setDismissedGettingStarted: (hasDismissedGettingStarted) => set({ hasDismissedGettingStarted }),
      onboardingProfile: null,
      setOnboardingProfile: (onboardingProfile) => set({ onboardingProfile }),
      onboardingChecklistExtras: {},
      markOnboardingStepDone: (key, done = true) =>
        set((state) => ({
          onboardingChecklistExtras: {
            ...state.onboardingChecklistExtras,
            [key]: done,
          },
        })),
      isRemoteUiSettingsReady: false,
      setRemoteUiSettingsReady: (isRemoteUiSettingsReady) => set({ isRemoteUiSettingsReady }),
      settingsComplexityMode: 'simple',
      setSettingsComplexityMode: (settingsComplexityMode) => set({ settingsComplexityMode }),

      // AI Default values & Setters
      aiEnabled: Boolean(
        import.meta.env.VITE_AI_API_KEY ||
        import.meta.env.VITE_AI_DAHL_API_KEY ||
        import.meta.env.VITE_AI_BYNARA_API_KEY ||
        import.meta.env.VITE_AI_GROQ_API_KEY ||
        import.meta.env.VITE_GROQ_API_KEY ||
        import.meta.env.VITE_GROQ_KEY ||
        import.meta.env.VITE_DAHL_KEY ||
        import.meta.env.VITE_BYNARA_KEY
      ),
      aiApiKey: import.meta.env.VITE_AI_API_KEY || '',
      aiBaseUrl: import.meta.env.VITE_AI_BASE_URL || 'https://router.bynara.id/v1',
      aiModel: import.meta.env.VITE_AI_MODEL || 'auto',
      aiBynaraApiKey: import.meta.env.VITE_AI_BYNARA_API_KEY || import.meta.env.VITE_BYNARA_KEY || '',
      aiDahlApiKey: import.meta.env.VITE_AI_DAHL_API_KEY || import.meta.env.VITE_DAHL_KEY || '',
      aiGroqApiKey: import.meta.env.VITE_AI_GROQ_API_KEY || import.meta.env.VITE_GROQ_API_KEY || import.meta.env.VITE_GROQ_KEY || '',
      aiFallbackEnabled: true,
      aiActiveModel: 'deepseek-v4-flash',
      // Off by default — this drives a server-side cron job that sends the user's own
      // Brain Dump notes to an AI provider, so it must be an explicit opt-in per user.
      brainDumpAutoOrganizeEnabled: false,
      setAiEnabled: (aiEnabled) => set({ aiEnabled }),
      setAiApiKey: (aiApiKey) => set({ aiApiKey, ...(aiApiKey.trim() ? { aiEnabled: true } : {}) }),
      setAiBaseUrl: (aiBaseUrl) => set({ aiBaseUrl }),
      setAiModel: (aiModel) => set({ aiModel }),
      setAiBynaraApiKey: (aiBynaraApiKey) => set({ aiBynaraApiKey }),
      setAiDahlApiKey: (aiDahlApiKey) => set({ aiDahlApiKey }),
      setAiGroqApiKey: (aiGroqApiKey) => set({ aiGroqApiKey }),
      setAiFallbackEnabled: (aiFallbackEnabled) => set({ aiFallbackEnabled }),
      setAiActiveModel: (aiActiveModel) => set({ aiActiveModel }),
      setBrainDumpAutoOrganizeEnabled: (brainDumpAutoOrganizeEnabled) => set({ brainDumpAutoOrganizeEnabled }),

      pageWidgetOrder: {
        dashboard: [...DASHBOARD_WIDGET_IDS],
        sleep: [...SLEEP_WIDGET_IDS],
        habits: [...HABITS_WIDGET_IDS],
      },
      pageWidgetVisible: {
        dashboard: DASHBOARD_WIDGET_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {} as Record<string, boolean>),
        sleep: SLEEP_WIDGET_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {} as Record<string, boolean>),
        habits: HABITS_WIDGET_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {} as Record<string, boolean>),
      },
      setPageWidgetOrder: (page, order) =>
        set((state) => ({
          pageWidgetOrder: { ...state.pageWidgetOrder, [page]: order },
          ...(page === 'dashboard' ? { dashboardWidgetOrder: order } : {}),
        })),
      setPageWidgetVisible: (page, visible) =>
        set((state) => ({
          pageWidgetVisible: { ...state.pageWidgetVisible, [page]: visible },
          ...(page === 'dashboard' ? { dashboardWidgetVisible: visible } : {}),
        })),
      togglePageWidget: (page, id) =>
        set((state) => {
          const currentVisible = {
            ...(state.pageWidgetVisible[page] ?? PAGE_WIDGET_DEFAULTS[page]?.reduce((acc, key) => ({ ...acc, [key]: true }), {} as Record<string, boolean>) ?? {}),
          };
          const nextVisible = { ...currentVisible, [id]: !currentVisible[id] };
          return {
            pageWidgetVisible: { ...state.pageWidgetVisible, [page]: nextVisible },
            ...(page === 'dashboard' ? { dashboardWidgetVisible: nextVisible } : {}),
          };
        }),
      movePageWidget: (page, id, direction) =>
        set((state) => {
          const current = [...(state.pageWidgetOrder[page] ?? PAGE_WIDGET_DEFAULTS[page] ?? [])];
          const i = current.indexOf(id);
          if (i === -1) return state;
          const j = direction === 'up' ? i - 1 : i + 1;
          if (j < 0 || j >= current.length) return state;
          [current[i], current[j]] = [current[j], current[i]];
          return {
            pageWidgetOrder: { ...state.pageWidgetOrder, [page]: current },
            ...(page === 'dashboard' ? { dashboardWidgetOrder: current } : {}),
          };
        }),
      resetPageWidgets: (page) =>
        set((state) => {
          const defaults = [...(PAGE_WIDGET_DEFAULTS[page] ?? [])];
          const visibleDefaults = defaults.reduce((acc, id) => ({ ...acc, [id]: true }), {} as Record<string, boolean>);
          return {
            pageWidgetOrder: { ...state.pageWidgetOrder, [page]: defaults },
            pageWidgetVisible: { ...state.pageWidgetVisible, [page]: visibleDefaults },
            ...(page === 'dashboard'
              ? { dashboardWidgetOrder: defaults, dashboardWidgetVisible: visibleDefaults }
              : {}),
          };
        }),
    }),
    {
      name: 'lifeos-ui-store',
      version: 2,
      migrate: (persistedState, version) => {
        const state = persistedState as Partial<PersistedUiSlice> | null;
        if (!state) return state;
        const mobileNavItems = Array.isArray(state.mobileNavItems)
          ? state.mobileNavItems.map((item) => (item === '/' ? '/dashboard' : item))
          : state.mobileNavItems;
        const pinnedNavItems = Array.isArray(state.pinnedNavItems)
          ? state.pinnedNavItems.map((item) => (item === '/' ? '/dashboard' : item))
          : state.pinnedNavItems;
        const desktopNavOrder = Array.isArray(state.desktopNavOrder)
          ? state.desktopNavOrder.map((item) => (item === '/' ? '/dashboard' : item))
          : state.desktopNavOrder;
        
        // Version 2 migration: default theme to 'system' so it dynamically matches iOS/OS appearance
        const theme = version < 2 || !state.theme ? 'system' : state.theme;

        return {
          ...state,
          mobileNavItems,
          pinnedNavItems,
          desktopNavOrder,
          theme,
        };
      },
      partialize: (state) => ({
        ...getPersistedUiSlice(state),
        // Per-device preference: persisted to localStorage, excluded from Supabase user_app_settings sync.
        quranAutoDownloadAudio: state.quranAutoDownloadAudio,
      }),
    }
  )
);

/** Serializable preferences: localStorage + Supabase `user_app_settings.settings`. */
export function getPersistedUiSlice(state: UIState): PersistedUiSlice {
  return {
    isSidebarCollapsed: state.isSidebarCollapsed,
    privacyMode: state.privacyMode,
    analyticsShowTips: state.analyticsShowTips,
    showWrappedReport: state.showWrappedReport,
    habitsPrayerDefaultExpanded: state.habitsPrayerDefaultExpanded,
    prayerLocationMode: state.prayerLocationMode,
    prayerLatitude: state.prayerLatitude,
    prayerLongitude: state.prayerLongitude,
    prayerLocationLabel: state.prayerLocationLabel,
    theme: state.theme,
    language: state.language,
    accentTheme: state.accentTheme,
    appFontScale: state.appFontScale,
    appFontFamily: state.appFontFamily,
    platformUIOverride: state.platformUIOverride,
    showSystemTray: state.showSystemTray,
    showAppFooter: state.showAppFooter,
    showTaskCreatedTime: state.showTaskCreatedTime,
    mobileNavItems: state.mobileNavItems,
    androidNavItems: state.androidNavItems,
    financeAccountLinks: state.financeAccountLinks,
    financeTransferOverrides: state.financeTransferOverrides,
    appCategoryOverrides: state.appCategoryOverrides,
    skippedWorkoutDays: state.skippedWorkoutDays,
    offWorkoutDays: state.offWorkoutDays,
    pinnedNavItems: state.pinnedNavItems,
    desktopNavOrder: state.desktopNavOrder,
    desktopNavVisible: state.desktopNavVisible,
    dashboardWidgetOrder: state.dashboardWidgetOrder,
    dashboardWidgetVisible: state.dashboardWidgetVisible,
    defaultTab: state.defaultTab,
    defaultTaskView: state.defaultTaskView,
    defaultTaskListId: state.defaultTaskListId,
    calendarShowTasks: state.calendarShowTasks,
    calendarShowHijri: state.calendarShowHijri,
    calendarHijriOffset: state.calendarHijriOffset,
    tasksUseModalForCreate: state.tasksUseModalForCreate,
    pageWidgetOrder: state.pageWidgetOrder,
    pageWidgetVisible: state.pageWidgetVisible,
    dashboardMode: state.dashboardMode,
    strategicHorizonDays: state.strategicHorizonDays,
    annualReviewNotesByYear: state.annualReviewNotesByYear,
    lastViewedWeeklyWrap: state.lastViewedWeeklyWrap,
    lastViewedMonthlyWrap: state.lastViewedMonthlyWrap,
    lastViewedYearlyWrap: state.lastViewedYearlyWrap,
    lastNotifiedWeeklyWrap: state.lastNotifiedWeeklyWrap,
    lastNotifiedMonthlyWrap: state.lastNotifiedMonthlyWrap,
    reportSleepTarget: state.reportSleepTarget,
    reportScreenTarget: state.reportScreenTarget,
    reportTasksTarget: state.reportTasksTarget,
    reportHabitsTarget: state.reportHabitsTarget,
    reportAutopilotEnabled: state.reportAutopilotEnabled,
    reportSleepTargetCurrent: state.reportSleepTargetCurrent,
    reportScreenTargetCurrent: state.reportScreenTargetCurrent,
    reportHabitsTargetCurrent: state.reportHabitsTargetCurrent,
    reportSleepTargetPrevious: state.reportSleepTargetPrevious,
    reportScreenTargetPrevious: state.reportScreenTargetPrevious,
    reportHabitsTargetPrevious: state.reportHabitsTargetPrevious,
    lastAutopilotAdjustedWeek: state.lastAutopilotAdjustedWeek,
    
    // AI state persistance
    aiEnabled: state.aiEnabled,
    aiApiKey: state.aiApiKey,
    aiBaseUrl: state.aiBaseUrl,
    aiModel: state.aiModel,
    aiBynaraApiKey: state.aiBynaraApiKey,
    aiDahlApiKey: state.aiDahlApiKey,
    aiGroqApiKey: state.aiGroqApiKey,
    aiFallbackEnabled: state.aiFallbackEnabled,
    aiActiveModel: state.aiActiveModel,
    brainDumpAutoOrganizeEnabled: state.brainDumpAutoOrganizeEnabled,
    settingsComplexityMode: state.settingsComplexityMode,
    hasCompletedTour: state.hasCompletedTour,
    hasCompletedOnboarding: state.hasCompletedOnboarding,
    hasDismissedGettingStarted: state.hasDismissedGettingStarted,
    onboardingProfile: state.onboardingProfile,
    onboardingChecklistExtras: state.onboardingChecklistExtras,
  };
}
