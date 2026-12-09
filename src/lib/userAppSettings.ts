import { isAppLanguage } from './i18n/types';
import { ANDROID_PRIMARY_HREFS, primaryItems } from './androidNav';
import type { TransferOverride } from './finance/ledger';
import {
  ACCENT_THEMES,
  DASHBOARD_WIDGET_IDS,
  DEFAULT_DASHBOARD_MODE,
  DEFAULT_DESKTOP_NAV,
  DEFAULT_MOBILE_NAV,
  DEFAULT_PINNED_NAV,
  HABITS_WIDGET_IDS,
  SLEEP_WIDGET_IDS,
  isDashboardMode,
  type AccentTheme,
  type DashboardMode,
  type OnboardingProfileMeta,
  type PersistedUiSlice,
  type StrategicHorizonDays,
} from '../stores/useUIStore';

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function asBool(x: unknown, fallback: boolean): boolean {
  return typeof x === 'boolean' ? x : fallback;
}

function asStr(x: unknown, fallback: string): string {
  return typeof x === 'string' ? x : fallback;
}

function asStrOrNull(x: unknown): string | null {
  if (x === null || x === undefined) return null;
  return typeof x === 'string' ? x : null;
}

function asNum(x: unknown, fallback: number): number {
  const n = typeof x === 'number' ? x : Number(x);
  return Number.isFinite(n) ? n : fallback;
}

function asStrArray(x: unknown, fallback: string[]): string[] {
  if (!Array.isArray(x)) return fallback;
  return x.filter((i): i is string => typeof i === 'string');
}

function normalizeMobileNavItems(items: string[]): string[] {
  return items.map((item) => (item === '/' ? '/dashboard' : item));
}

function asRecordBool(x: unknown, fallback: Record<string, boolean>): Record<string, boolean> {
  if (!isRecord(x)) return { ...fallback };
  const out: Record<string, boolean> = { ...fallback };
  for (const k of Object.keys(x)) {
    if (typeof x[k] === 'boolean') out[k] = x[k] as boolean;
  }
  return out;
}

function asPageOrder(x: unknown, fallback: Record<string, string[]>): Record<string, string[]> {
  if (!isRecord(x)) return { ...fallback };
  const out: Record<string, string[]> = { ...fallback };
  for (const page of Object.keys(fallback)) {
    const v = x[page];
    if (Array.isArray(v) && v.every((i) => typeof i === 'string')) {
      out[page] = v as string[];
    }
  }
  return out;
}

function asPageVisible(
  x: unknown,
  fallback: Record<string, Record<string, boolean>>
): Record<string, Record<string, boolean>> {
  if (!isRecord(x)) return { ...fallback };
  const out: Record<string, Record<string, boolean>> = {};
  for (const page of Object.keys(fallback)) {
    const inner = x[page];
    out[page] = asRecordBool(inner, fallback[page] ?? {});
  }
  return out;
}

function asDashboardMode(x: unknown, fallback: DashboardMode): DashboardMode {
  return typeof x === 'string' && isDashboardMode(x) ? x : fallback;
}

function asStrategicHorizonDays(x: unknown, fallback: StrategicHorizonDays): StrategicHorizonDays {
  const n = typeof x === 'number' ? x : Number(x);
  if (n === 30 || n === 90 || n === 180) return n;
  return fallback;
}

function asAnnualReviewNotesByYear(x: unknown): Record<string, string> {
  if (!isRecord(x)) return {};
  const out: Record<string, string> = {};
  for (const k of Object.keys(x)) {
    const v = x[k];
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

function asOnboardingProfile(x: unknown): OnboardingProfileMeta | null {
  if (!isRecord(x)) return null;
  const focusAreas = asStrArray(x.focusAreas, []);
  const workflowStyle = asStr(x.workflowStyle, 'prayer_anchored');
  const tailoredChecklistKeys = Array.isArray(x.tailoredChecklistKeys)
    ? asStrArray(x.tailoredChecklistKeys, [])
    : undefined;
  const profileLabel = typeof x.profileLabel === 'string' ? x.profileLabel : undefined;
  const source = x.source === 'ai' || x.source === 'deterministic' ? x.source : undefined;
  return {
    focusAreas,
    workflowStyle,
    ...(tailoredChecklistKeys ? { tailoredChecklistKeys } : {}),
    ...(profileLabel ? { profileLabel } : {}),
    ...(source ? { source } : {}),
  };
}

/** Turn remote JSON into a safe partial to merge into the UI store. */
export function parsePersistedUiFromRemote(remote: unknown): Partial<PersistedUiSlice> | null {
  if (!isRecord(remote)) return null;

  const patch: Partial<PersistedUiSlice> = {};

  patch.isSidebarCollapsed = asBool(remote.isSidebarCollapsed, false);
  patch.privacyMode = asBool(remote.privacyMode, false);
  patch.analyticsShowTips = asBool(remote.analyticsShowTips, true);
  patch.habitsPrayerDefaultExpanded = asBool(remote.habitsPrayerDefaultExpanded, true);

  const plm = remote.prayerLocationMode;
  patch.prayerLocationMode = plm === 'device' || plm === 'city' ? plm : 'city';
  patch.prayerLatitude = asNum(remote.prayerLatitude, 30.0444);
  patch.prayerLongitude = asNum(remote.prayerLongitude, 31.2357);
  patch.prayerLocationLabel = asStr(remote.prayerLocationLabel, 'Cairo, Egypt');

  const th = remote.theme;
  patch.theme = th === 'light' || th === 'dark' || th === 'system' ? th : 'system';

  const ac = remote.accentTheme;
  patch.accentTheme = (ACCENT_THEMES as readonly string[]).includes(ac as string)
    ? (ac as AccentTheme)
    : 'zinc';

  const po = remote.platformUIOverride;
  patch.platformUIOverride = po === 'auto' || po === 'web' || po === 'pake' || po === 'linux' ? po : 'auto';
  patch.showAppFooter = asBool(remote.showAppFooter, false);

  {
    const nav = asStrArray(remote.mobileNavItems, DEFAULT_MOBILE_NAV);
    patch.mobileNavItems = nav.length > 0 ? normalizeMobileNavItems(nav) : [...DEFAULT_MOBILE_NAV];
  }
  if (isRecord(remote.financeAccountLinks)) {
    patch.financeAccountLinks = Object.fromEntries(
      Object.entries(remote.financeAccountLinks).filter((e): e is [string, string] => typeof e[1] === 'string'),
    );
  }
  if (isRecord(remote.financeTransferOverrides)) {
    patch.financeTransferOverrides = Object.fromEntries(
      Object.entries(remote.financeTransferOverrides).filter(
        (e): e is [string, TransferOverride] => e[1] === 'transfer' || e[1] === 'normal',
      ),
    );
  }
  if (isRecord(remote.appCategoryOverrides)) {
    patch.appCategoryOverrides = Object.fromEntries(
      Object.entries(remote.appCategoryOverrides).filter((e): e is [string, string] => typeof e[1] === 'string'),
    );
  }
  if (Array.isArray(remote.skippedWorkoutDays)) {
    patch.skippedWorkoutDays = Array.from(
      new Set(
        remote.skippedWorkoutDays.filter(
          (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d),
        ),
      ),
    ).sort();
  }
  if (Array.isArray(remote.offWorkoutDays)) {
    patch.offWorkoutDays = Array.from(
      new Set(
        remote.offWorkoutDays.filter(
          (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d),
        ),
      ),
    ).sort();
  }
  patch.androidNavItems = primaryItems(asStrArray(remote.androidNavItems, [...ANDROID_PRIMARY_HREFS])).map(
    (item) => item.href,
  );
  {
    const nav = asStrArray(remote.pinnedNavItems, DEFAULT_PINNED_NAV);
    patch.pinnedNavItems = nav.length > 0 ? normalizeMobileNavItems(nav) : [...DEFAULT_PINNED_NAV];
  }
  {
    const nav = asStrArray(remote.desktopNavOrder, [...DEFAULT_DESKTOP_NAV]);
    patch.desktopNavOrder = nav.length > 0 ? normalizeMobileNavItems(nav) : [...DEFAULT_DESKTOP_NAV];
  }
  patch.desktopNavVisible = asRecordBool(
    remote.desktopNavVisible,
    DEFAULT_DESKTOP_NAV.reduce((acc, href) => ({ ...acc, [href]: true }), {} as Record<string, boolean>)
  );

  {
    const ord = asStrArray(remote.dashboardWidgetOrder, [...DASHBOARD_WIDGET_IDS]);
    patch.dashboardWidgetOrder = ord.length > 0 ? ord : [...DASHBOARD_WIDGET_IDS];
  }
  patch.dashboardWidgetVisible = asRecordBool(
    remote.dashboardWidgetVisible,
    DASHBOARD_WIDGET_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {} as Record<string, boolean>)
  );

  patch.defaultTab = asStr(remote.defaultTab, 'dashboard');
  patch.defaultTaskView = asStrOrNull(remote.defaultTaskView);
  patch.defaultTaskListId = asStrOrNull(remote.defaultTaskListId);
  patch.calendarShowTasks = asBool(remote.calendarShowTasks, true);

  const defaultOrder = {
    dashboard: [...DASHBOARD_WIDGET_IDS],
    sleep: [...SLEEP_WIDGET_IDS],
    habits: [...HABITS_WIDGET_IDS],
  };
  patch.pageWidgetOrder = asPageOrder(remote.pageWidgetOrder, defaultOrder);

  const defaultVisible = {
    dashboard: DASHBOARD_WIDGET_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {} as Record<string, boolean>),
    sleep: SLEEP_WIDGET_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {} as Record<string, boolean>),
    habits: HABITS_WIDGET_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {} as Record<string, boolean>),
  };
  patch.pageWidgetVisible = asPageVisible(remote.pageWidgetVisible, defaultVisible);

  patch.dashboardMode = asDashboardMode(remote.dashboardMode, DEFAULT_DASHBOARD_MODE);
  patch.strategicHorizonDays = asStrategicHorizonDays(remote.strategicHorizonDays, 90);
  patch.annualReviewNotesByYear = asAnnualReviewNotesByYear(remote.annualReviewNotesByYear);
  patch.lastViewedWeeklyWrap = asStrOrNull(remote.lastViewedWeeklyWrap);
  patch.lastViewedMonthlyWrap = asStrOrNull(remote.lastViewedMonthlyWrap);
  patch.lastViewedYearlyWrap = asStrOrNull(remote.lastViewedYearlyWrap);
  patch.lastNotifiedWeeklyWrap = asStrOrNull(remote.lastNotifiedWeeklyWrap);
  patch.lastNotifiedMonthlyWrap = asStrOrNull(remote.lastNotifiedMonthlyWrap);
  patch.reportSleepTarget = asNum(remote.reportSleepTarget, 8);
  patch.reportScreenTarget = asNum(remote.reportScreenTarget, 8);
  patch.reportTasksTarget = asNum(remote.reportTasksTarget, 5);
  patch.reportHabitsTarget = asNum(remote.reportHabitsTarget, 100);
  patch.reportAutopilotEnabled = asBool(remote.reportAutopilotEnabled, false);
  patch.reportSleepTargetCurrent = asNum(remote.reportSleepTargetCurrent, asNum(remote.reportSleepTarget, 8));
  patch.reportScreenTargetCurrent = asNum(remote.reportScreenTargetCurrent, asNum(remote.reportScreenTarget, 8));
  patch.reportHabitsTargetCurrent = asNum(remote.reportHabitsTargetCurrent, asNum(remote.reportHabitsTarget, 100));
  patch.reportSleepTargetPrevious = asNum(remote.reportSleepTargetPrevious, asNum(remote.reportSleepTarget, 8));
  patch.reportScreenTargetPrevious = asNum(remote.reportScreenTargetPrevious, asNum(remote.reportScreenTarget, 8));
  patch.reportHabitsTargetPrevious = asNum(remote.reportHabitsTargetPrevious, asNum(remote.reportHabitsTarget, 100));
  patch.lastAutopilotAdjustedWeek = asStrOrNull(remote.lastAutopilotAdjustedWeek);
  patch.brainDumpAutoOrganizeEnabled = asBool(remote.brainDumpAutoOrganizeEnabled, false);
  if (isAppLanguage(remote.language)) {
    patch.language = remote.language;
  }
  if (remote.settingsComplexityMode === 'simple' || remote.settingsComplexityMode === 'advanced') {
    patch.settingsComplexityMode = remote.settingsComplexityMode;
  }
  if (typeof remote.hasCompletedTour === 'boolean') {
    patch.hasCompletedTour = remote.hasCompletedTour;
  }
  if (typeof remote.hasCompletedOnboarding === 'boolean') {
    patch.hasCompletedOnboarding = remote.hasCompletedOnboarding;
  } else if (remote.hasCompletedTour === true) {
    // Legacy migration: users who already finished the old onboarding tour should not
    // be interrupted by the new setup wizard after upgrade.
    patch.hasCompletedOnboarding = true;
  }
  if (typeof remote.hasDismissedGettingStarted === 'boolean') {
    patch.hasDismissedGettingStarted = remote.hasDismissedGettingStarted;
  }
  if (remote.onboardingProfile !== undefined) {
    patch.onboardingProfile = asOnboardingProfile(remote.onboardingProfile);
  }
  if (isRecord(remote.onboardingChecklistExtras)) {
    patch.onboardingChecklistExtras = asRecordBool(remote.onboardingChecklistExtras, {});
  }

  return patch;
}
