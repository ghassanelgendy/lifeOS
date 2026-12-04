import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays, subMonths, subWeeks, addWeeks, startOfWeek, endOfWeek, startOfMonth, endOfMonth, getDay, parseISO, differenceInCalendarDays } from 'date-fns';
import { Monitor, Globe, TrendingUp, TrendingDown, RefreshCw, Lightbulb, Calendar, ChevronLeft, ChevronRight, Search, ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, AreaChart, Area } from 'recharts';
import { cn } from '../lib/utils';
import {
  screentimeDateKey,
  screentimeUiPlatform,
  platformLabelTracked as platformLabel,
  detectActiveScreentimePlatforms,
  formatActivePlatformsLabel,
  type ScreentimeUiPlatform,
} from '../lib/screentimePlatform';
import { useTodayScreentime, useScreentimeMetrics, useScreentimeAppStats, useScreentimeWebsiteStats, useScreentimeDailySummaries } from '../hooks/useScreentime';
import { useUIStore } from '../stores/useUIStore';
import { useI18n } from '../lib/i18n';
import { categoryLabel } from '../lib/screentimeCategory';
import { isBrowserApp, categoryForDomain, packageId } from '../../supabase/functions/_shared/appCategories.ts';
import { useQueryClient } from '@tanstack/react-query';
import { Button, SectionLoader } from '../components/ui';
import { DeviceSyncHub } from '../components/integrations/DeviceSyncHub';
import { CategoryPickerModal, type PickerApp } from '../components/screentime/CategoryPickerModal';
  /** Format minutes as hours when eligible (e.g. 90 → "1.5h", 45 → "45m"). */
  function formatDurationMinutes(mins: number): string {
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m > 0 ? `${h}h ${m}m` : `${h}h`;
    }
    return `${mins}m`;
  }

  type ViewPeriod = 'today' | 'yesterday' | 'week' | 'month' | 'lastMonth' | '30days' | 'custom';

  export default function Screentime() {
    const { privacyMode } = useUIStore();
    const { lang } = useI18n();
    const today = new Date();
    const todayStr = format(today, 'yyyy-MM-dd');
  const [period, setPeriod] = useState<ViewPeriod>('today');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [customStartDate, setCustomStartDate] = useState(todayStr);
  const [customEndDate, setCustomEndDate] = useState(todayStr);
  const [showAllApps, setShowAllApps] = useState(false);
  const [weekStart, setWeekStart] = useState<string>(() => format(startOfWeek(today), 'yyyy-MM-dd'));
  const [platformFilter, setPlatformFilter] = useState<'all' | 'android' | 'ios' | 'windows' | 'linux'>('all');
  const [appSearchQuery, setAppSearchQuery] = useState('');
  const [pickerApp, setPickerApp] = useState<PickerApp | null>(null);
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queryClient = useQueryClient();

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['screentime'] });
    setIsRefreshing(false);
  };

  const getDateRange = (): { start: string; end: string } => {
    switch (period) {
      case 'today':
        // Fetch this week so we have data for weekly charts; cards filter to today only
        return { start: format(startOfWeek(today), 'yyyy-MM-dd'), end: todayStr };
      case 'yesterday': {
          const y = format(subDays(today, 1), 'yyyy-MM-dd');
          return { start: y, end: y };
        }
      case 'week': {
        const weekEndStr = format(endOfWeek(parseISO(weekStart)), 'yyyy-MM-dd');
        // Current week: only show days up to today (e.g. Sun + Mon if today is Monday). Past weeks: full 7 days.
        const end = weekEndStr > todayStr ? todayStr : weekEndStr;
        return { start: weekStart, end };
      }
        case 'month':
          return {
            start: format(startOfMonth(today), 'yyyy-MM-dd'),
            end: format(endOfMonth(today), 'yyyy-MM-dd'),
          };
        case 'lastMonth': {
          const lastMonthDate = subMonths(today, 1);
          return {
            start: format(startOfMonth(lastMonthDate), 'yyyy-MM-dd'),
            end: format(endOfMonth(lastMonthDate), 'yyyy-MM-dd'),
          };
        }
        case '30days':
          return {
            start: format(subDays(today, 30), 'yyyy-MM-dd'),
            end: todayStr,
          };
        case 'custom': {
          const lo = customStartDate <= customEndDate ? customStartDate : customEndDate;
          const hi = customStartDate <= customEndDate ? customEndDate : customStartDate;
          return { start: lo, end: hi };
        }
        default:
          return { start: todayStr, end: todayStr };
      }
    };

    const { start, end } = getDateRange();
    const { data: appStats = [], isLoading: appsLoading } = useScreentimeAppStats(start, end);
    const { data: websiteStats = [], isLoading: websitesLoading } = useScreentimeWebsiteStats(start, end);
    const { data: summaries = [], isLoading: summariesLoading } = useScreentimeDailySummaries(start, end);
    const todayData = useTodayScreentime();
    const { avg7Days, trend, avgSwitches7Days } = useScreentimeMetrics(14);

    const isLoading = appsLoading || websitesLoading || summariesLoading;

    // Today / yesterday: single-day cards. Other periods (incl. custom range): filter to [start, end] from getDateRange.
    const displayStart =
      period === 'today' ? todayStr : period === 'yesterday' ? format(subDays(today, 1), 'yyyy-MM-dd') : start;
    const displayEnd =
      period === 'today' ? todayStr : period === 'yesterday' ? format(subDays(today, 1), 'yyyy-MM-dd') : end;
    const statsForDisplay = useMemo(() => {
      if (period === 'today' && isLoading && todayData?.rawAppStats?.length) {
        return todayData.rawAppStats;
      }
      return appStats.filter((s) => {
        const d = screentimeDateKey(s.date);
        return d >= displayStart && d <= displayEnd;
      });
    }, [appStats, displayStart, displayEnd, period, isLoading, todayData]);

    const websitesForDisplay = useMemo(() => {
      if (period === 'today' && isLoading && todayData?.rawWebsiteStats?.length) {
        return todayData.rawWebsiteStats;
      }
      return websiteStats.filter((s) => {
        const d = screentimeDateKey(s.date);
        return d >= displayStart && d <= displayEnd;
      });
    }, [websiteStats, displayStart, displayEnd, period, isLoading, todayData]);

    const summariesForDisplay = useMemo(() => {
      if (period === 'today' && isLoading && todayData?.dailySummaries?.length) {
        return todayData.dailySummaries;
      }
      return summaries.filter((s) => {
        const d = screentimeDateKey(s.date);
        return d >= displayStart && d <= displayEnd;
      });
    }, [summaries, displayStart, displayEnd, period, isLoading, todayData]);

    // Auto-detect which device platforms actually have logs for this account so an
    // Android-only (or iOS-only) account never sees empty Windows/Linux/iOS rows or filters.
    const activePlatforms = useMemo(
      () =>
        detectActiveScreentimePlatforms(
          appStats,
          websiteStats,
          summaries,
          todayData?.recentAppStats,
          todayData?.recentWebsiteStats,
          todayData?.recentSummaries
        ),
      [
        appStats,
        websiteStats,
        summaries,
        todayData?.recentAppStats,
        todayData?.recentWebsiteStats,
        todayData?.recentSummaries,
      ]
    );
    const activePlatformsLabel = useMemo(
      () => formatActivePlatformsLabel(activePlatforms),
      [activePlatforms]
    );
    const hasPlatform = (p: ScreentimeUiPlatform) => activePlatforms.includes(p);
    const effectivePlatformFilter: 'all' | ScreentimeUiPlatform =
      platformFilter !== 'all' && activePlatforms.includes(platformFilter) ? platformFilter : 'all';

    // Aggregate by (app_name, platform)
    const aggregatedApps = statsForDisplay.reduce((acc, stat) => {
      const bucket = screentimeUiPlatform(stat.platform);
      if (!bucket) return acc;
      const key = `${stat.app_name}|${bucket}`;
      const conf = stat.category_confidence ?? 0;
      if (!acc[key]) {
        acc[key] = {
          app_name: stat.app_name,
          category: stat.category || 'Uncategorized',
          process_path: stat.process_path ?? null,
          category_confidence: conf,
          category_source: stat.category_source,
          total_time_seconds: 0,
          session_count: 0,
          platform: stat.platform,
          source: stat.source,
        };
      } else if (conf > (acc[key].category_confidence ?? 0)) {
        acc[key].category = stat.category || 'Uncategorized';
        acc[key].category_confidence = conf;
        acc[key].category_source = stat.category_source;
        acc[key].process_path = stat.process_path ?? null;
      }
      acc[key].total_time_seconds += stat.total_time_seconds;
      acc[key].session_count += stat.session_count;
      return acc;
    }, {} as Record<string, { app_name: string; category: string; process_path: string | null; category_confidence: number; category_source?: string; total_time_seconds: number; session_count: number; platform: string; source: string }>);

    const allAppsSorted = Object.values(aggregatedApps)
      .filter((app) => {
        if (effectivePlatformFilter === 'all') return true;
        const b = screentimeUiPlatform(app.platform);
        return effectivePlatformFilter === b;
      })
      .sort((a, b) => b.total_time_seconds - a.total_time_seconds)
      .map((app) => ({
        ...app,
        minutes: Math.round(app.total_time_seconds / 60),
        hours: Math.floor(app.total_time_seconds / 3600),
        remainingMinutes: Math.round((app.total_time_seconds % 3600) / 60),
        platformLabel: platformLabel(app.platform),
      }));

    const reviewCount = allAppsSorted.filter((app) => app.category === 'Uncategorized').length;
    const reviewingOnly = needsReviewOnly && reviewCount > 0;
    const baseApps = reviewingOnly
      ? allAppsSorted.filter((app) => app.category === 'Uncategorized')
      : allAppsSorted;

    // Filter by search (app name + category)
    const appSearchLower = appSearchQuery.trim().toLowerCase();
    const appsFilteredBySearch = appSearchLower
      ? baseApps.filter(
          (app) =>
            (app.app_name || '').toLowerCase().includes(appSearchLower) ||
            (app.category || '').toLowerCase().includes(appSearchLower) ||
            categoryLabel(app.category || 'Uncategorized', lang).toLowerCase().includes(appSearchLower)
        )
      : baseApps;

    const INITIAL_APPS_SHOWN = 15;
    const topApps = appsFilteredBySearch.slice(0, INITIAL_APPS_SHOWN);
    const appsToShow = showAllApps || reviewingOnly ? appsFilteredBySearch : topApps;

    const openCategoryPicker = (app: (typeof allAppsSorted)[number]) => {
      const extraKeys = Array.from(
        new Set(
          statsForDisplay
            .filter((s) => s.app_name === app.app_name)
            .map((s) => packageId({ appName: s.app_name, processPath: s.process_path, platform: s.platform }))
            .filter((pkg): pkg is string => Boolean(pkg))
            .map((pkg) => `pkg:${pkg}`)
        )
      );
      setPickerApp({
        app_name: app.app_name,
        process_path: app.process_path,
        platform: app.platform,
        category: app.category,
        category_source: app.category_source,
        extraKeys,
      });
    };

    // Category breakdown: aggregate by category
    const categoryBreakdown = useMemo(() => {
      const byCategory = new Map<string, { ios: number; android: number; windows: number; linux: number }>();
      
      // Normalize category names (merge variations like "WebBrowsing" and "Web Browsing")
      const normalizeCategory = (cat: string): string => {
        const normalized = (cat || 'Uncategorized').trim();
        // Merge WebBrowsing variations
        if (/^web\s*browsing$/i.test(normalized)) return 'Web Browsing';
        return normalized;
      };
      
      statsForDisplay.forEach((stat) => {
        const bucket = screentimeUiPlatform(stat.platform);
        if (!bucket) return;
        const category = normalizeCategory(stat.category || 'Uncategorized');
        const existing = byCategory.get(category) || { ios: 0, android: 0, windows: 0, linux: 0 };
        if (bucket === 'ios') existing.ios += stat.total_time_seconds;
        else if (bucket === 'android') existing.android += stat.total_time_seconds;
        else if (bucket === 'windows') existing.windows += stat.total_time_seconds;
        else if (bucket === 'linux') existing.linux += stat.total_time_seconds;
        byCategory.set(category, existing);
      });

      const hasIOSBrowser = statsForDisplay.some(s => screentimeUiPlatform(s.platform) === 'ios' && isBrowserApp(s.app_name, s.process_path));
      const hasAndroidBrowser = statsForDisplay.some(s => screentimeUiPlatform(s.platform) === 'android' && isBrowserApp(s.app_name, s.process_path));
      const hasWindowsBrowser = statsForDisplay.some(s => screentimeUiPlatform(s.platform) === 'windows' && isBrowserApp(s.app_name, s.process_path));
      const hasLinuxBrowser = statsForDisplay.some(s => screentimeUiPlatform(s.platform) === 'linux' && isBrowserApp(s.app_name, s.process_path));

      websitesForDisplay.forEach((stat) => {
        const bucket = screentimeUiPlatform(stat.platform);
        if (!bucket) return;
        if (bucket === 'ios' && hasIOSBrowser) return; // skip websites if browser is counted
        if (bucket === 'android' && hasAndroidBrowser) return;
        if (bucket === 'windows' && hasWindowsBrowser) return; // skip websites if browser is counted
        if (bucket === 'linux' && hasLinuxBrowser) return; // skip websites if browser is counted
        
        const webCategory = categoryForDomain(stat.domain) ?? 'Web domains';
        const existing = byCategory.get(webCategory) || { ios: 0, android: 0, windows: 0, linux: 0 };
        if (bucket === 'ios') existing.ios += stat.total_time_seconds;
        else if (bucket === 'android') existing.android += stat.total_time_seconds;
        else if (bucket === 'windows') existing.windows += stat.total_time_seconds;
        else if (bucket === 'linux') existing.linux += stat.total_time_seconds;
        byCategory.set(webCategory, existing);
      });
      const total = Array.from(byCategory.values()).reduce((sum, times) => sum + times.ios + times.android + times.windows + times.linux, 0);
      const allUseHours = Array.from(byCategory.values()).some(times => {
        const iosMin = Math.round(times.ios / 60);
        const androidMin = Math.round(times.android / 60);
        const winMin = Math.round(times.windows / 60);
        const linMin = Math.round(times.linux / 60);
        return iosMin >= 60 || androidMin >= 60 || winMin >= 60 || linMin >= 60;
      });
      
      return Array.from(byCategory.entries())
        .map(([category, times]) => {
          const iosMinutes = Math.round(times.ios / 60);
          const androidMinutes = Math.round(times.android / 60);
          const windowsMinutes = Math.round(times.windows / 60);
          const linuxMinutes = Math.round(times.linux / 60);
          const totalMinutes = iosMinutes + androidMinutes + windowsMinutes + linuxMinutes;
          const totalSeconds = times.ios + times.android + times.windows + times.linux;
          const percentage = total > 0 ? Math.round((totalSeconds / total) * 100) : 0;
          
          // Convert all to the same unit for chart (hours if any category >= 60min, else minutes)
          const iosForChart = allUseHours ? Math.round((times.ios / 3600) * 10) / 10 : iosMinutes;
          const androidForChart = allUseHours ? Math.round((times.android / 3600) * 10) / 10 : androidMinutes;
          const windowsForChart = allUseHours ? Math.round((times.windows / 3600) * 10) / 10 : windowsMinutes;
          const linuxForChart = allUseHours ? Math.round((times.linux / 3600) * 10) / 10 : linuxMinutes;
          
          return {
            category: categoryLabel(category, lang),
            rawCategory: category,
            ios: iosForChart,
            android: androidForChart,
            windows: windowsForChart,
            linux: linuxForChart,
            iosMinutes,
            androidMinutes,
            windowsMinutes,
            linuxMinutes,
            totalMinutes,
            iosHours: Math.round((times.ios / 3600) * 10) / 10,
            androidHours: Math.round((times.android / 3600) * 10) / 10,
            windowsHours: Math.round((times.windows / 3600) * 10) / 10,
            linuxHours: Math.round((times.linux / 3600) * 10) / 10,
            totalHours: Math.round((totalSeconds / 3600) * 10) / 10,
            percentage,
            useHours: allUseHours,
          };
        })
        .sort((a, b) => b.totalMinutes - a.totalMinutes)
        .filter(cat => cat.totalMinutes > 0);
    }, [statsForDisplay, websitesForDisplay, lang]);

    // Only iOS and Windows — use websitesForDisplay for cards
    const aggregatedWebsites = websitesForDisplay.reduce((acc, stat) => {
      const bucket = screentimeUiPlatform(stat.platform);
      if (!bucket) return acc;
      const key = `${stat.domain}|${bucket}`;
      if (!acc[key]) {
        acc[key] = {
          domain: stat.domain,
          favicon_url: stat.favicon_url ?? undefined,
          total_time_seconds: 0,
          session_count: 0,
          platform: stat.platform,
          source: stat.source,
        };
      }
      acc[key].total_time_seconds += stat.total_time_seconds;
      acc[key].session_count += stat.session_count;
      return acc;
    }, {} as Record<string, { domain: string; favicon_url?: string; total_time_seconds: number; session_count: number; platform: string; source: string }>);

    const topWebsites = Object.values(aggregatedWebsites)
      .sort((a, b) => b.total_time_seconds - a.total_time_seconds)
      .slice(0, 15)
      .map((site) => ({
        ...site,
        minutes: Math.round(site.total_time_seconds / 60),
        hours: Math.floor(site.total_time_seconds / 3600),
        remainingMinutes: Math.round((site.total_time_seconds % 3600) / 60),
        platformLabel: platformLabel(site.platform),
      }));

     // Total = app + domain (browser) time per device (deduplicated to avoid double counting browser and websites)
    const { totalSeconds, totalMinutes, totalHours, remainingMinutes, iosSeconds, androidSeconds, windowsSeconds, linuxSeconds } = useMemo(() => {
      let ios = 0;
      let android = 0;
      let win = 0;
      let linux = 0;
      
      const hasIOSBrowser = statsForDisplay.some(s => screentimeUiPlatform(s.platform) === 'ios' && isBrowserApp(s.app_name, s.process_path));
      const hasAndroidBrowser = statsForDisplay.some(s => screentimeUiPlatform(s.platform) === 'android' && isBrowserApp(s.app_name, s.process_path));
      const hasWindowsBrowser = statsForDisplay.some(s => screentimeUiPlatform(s.platform) === 'windows' && isBrowserApp(s.app_name, s.process_path));
      const hasLinuxBrowser = statsForDisplay.some(s => screentimeUiPlatform(s.platform) === 'linux' && isBrowserApp(s.app_name, s.process_path));

      const add = (platform: string | null | undefined, seconds: number, isWebsite: boolean) => {
        const b = screentimeUiPlatform(platform);
        if (b === 'ios') {
          if (isWebsite && hasIOSBrowser) return; // skip websites if browser is counted
          ios += seconds;
        } else if (b === 'android') {
          if (isWebsite && hasAndroidBrowser) return;
          android += seconds;
        } else if (b === 'windows') {
          if (isWebsite && hasWindowsBrowser) return; // skip websites if browser is counted
          win += seconds;
        } else if (b === 'linux') {
          if (isWebsite && hasLinuxBrowser) return; // skip websites if browser is counted
          linux += seconds;
        }
      };
      statsForDisplay.forEach((stat) => add(stat.platform, stat.total_time_seconds, false));
      websitesForDisplay.forEach((stat) => add(stat.platform, stat.total_time_seconds, true));
      const total = ios + android + win + linux;
      const mins = Math.round(total / 60);
      return {
        totalSeconds: total,
        totalMinutes: mins,
        totalHours: Math.floor(mins / 60),
        remainingMinutes: mins % 60,
        iosSeconds: ios,
        androidSeconds: android,
        windowsSeconds: win,
        linuxSeconds: linux,
      };
    }, [statsForDisplay, websitesForDisplay]);

    // Chart data: Android, iOS, Windows, Linux. When period is 'week' use full week (start..end); else first-to-last day with data.
    const chartData = useMemo(() => {
      const byDate = new Map<string, { ios: number; android: number; windows: number; linux: number }>();

      // Pre-calculate which dates have browser apps to avoid double counting
      const browserDatesIOS = new Set<string>();
      const browserDatesAndroid = new Set<string>();
      const browserDatesWindows = new Set<string>();
      const browserDatesLinux = new Set<string>();
      appStats.forEach(stat => {
        const d = screentimeDateKey(stat.date);
        const b = screentimeUiPlatform(stat.platform);
        if (d && b && isBrowserApp(stat.app_name, stat.process_path)) {
          if (b === 'ios') browserDatesIOS.add(d);
          else if (b === 'android') browserDatesAndroid.add(d);
          else if (b === 'windows') browserDatesWindows.add(d);
          else if (b === 'linux') browserDatesLinux.add(d);
        }
      });

      const bump = (dateRaw: string, platform: string | null | undefined, seconds: number, isWebsite: boolean) => {
        const d = screentimeDateKey(dateRaw);
        if (!d) return;
        const b = screentimeUiPlatform(platform);
        if (!b) return;

        if (isWebsite) {
          if (b === 'ios' && browserDatesIOS.has(d)) return;
          if (b === 'android' && browserDatesAndroid.has(d)) return;
          if (b === 'windows' && browserDatesWindows.has(d)) return;
          if (b === 'linux' && browserDatesLinux.has(d)) return;
        }

        const existing = byDate.get(d) || { ios: 0, android: 0, windows: 0, linux: 0 };
        if (b === 'ios') existing.ios += seconds;
        else if (b === 'android') existing.android += seconds;
        else if (b === 'windows') existing.windows += seconds;
        else if (b === 'linux') existing.linux += seconds;
        byDate.set(d, existing);
      };

      appStats.forEach((stat) => bump(stat.date, stat.platform, stat.total_time_seconds, false));
      websiteStats.forEach((stat) => bump(stat.date, stat.platform, stat.total_time_seconds, true));

      let minDate: string;
      let maxDate: string;
      if (period === 'week' || period === 'today' || period === 'custom') {
        minDate = start;
        maxDate = end;
      } else {
        const datesWithData = Array.from(byDate.keys()).filter(
          (date) => (byDate.get(date)?.ios ?? 0) > 0 || (byDate.get(date)?.android ?? 0) > 0 || (byDate.get(date)?.windows ?? 0) > 0 || (byDate.get(date)?.linux ?? 0) > 0
        ).sort();
        if (datesWithData.length === 0) return [];
        minDate = datesWithData[0];
        maxDate = datesWithData[datesWithData.length - 1];
      }

      const dates: string[] = [];
      const d = new Date(minDate);
      const endDate = new Date(maxDate);
      while (d <= endDate) {
        dates.push(format(d, 'yyyy-MM-dd'));
        d.setDate(d.getDate() + 1);
      }

      return dates.map((date) => {
        const row = byDate.get(date) || { ios: 0, android: 0, windows: 0, linux: 0 };
        return {
          date,
          dateLabel: format(parseISO(date), 'MMM d'),
          ios: Math.round(row.ios / 60),
          android: Math.round(row.android / 60),
          windows: Math.round(row.windows / 60),
          linux: Math.round(row.linux / 60),
          minutes: Math.round((row.ios + row.android + row.windows + row.linux) / 60),
        };
      });
    }, [appStats, websiteStats, period, start, end]);

    // Latest date+time with usage per device (for tiny "pushed when" indicator)
    const deviceLastPush = useMemo(() => {
      let windowsLast: string | null = null;
      let iosLast: string | null = null;
      let androidLast: string | null = null;
      let linuxLast: string | null = null;
      const toTime = (s: {
        date: string;
        last_active_at?: string | null;
        last_seen_at?: string | null;
        updated_at?: string;
        created_at?: string;
      }) => {
        const ts = s.last_active_at || s.last_seen_at || s.updated_at || s.created_at;
        return ts ? new Date(ts).getTime() : null;
      };
      const pickLatest = (stat: {
        last_active_at?: string | null;
        last_seen_at?: string | null;
        updated_at?: string;
        created_at?: string;
        date: string;
      }) =>
        stat.updated_at || stat.last_active_at || stat.last_seen_at || stat.created_at || null;
      const consider = (stat: {
        platform?: string | null;
        last_active_at?: string | null;
        last_seen_at?: string | null;
        updated_at?: string;
        created_at?: string;
        date: string;
      }) => {
        const b = screentimeUiPlatform(stat.platform);
        if (!b) return;
        const t = toTime(stat);
        if (t === null) return; // skip entries with no real timestamp
        const picked = pickLatest(stat);
        if (!picked) return;
        if (b === 'windows' && (!windowsLast || t > new Date(windowsLast).getTime())) windowsLast = picked;
        if (b === 'ios' && (!iosLast || t > new Date(iosLast).getTime())) iosLast = picked;
        if (b === 'android' && (!androidLast || t > new Date(androidLast).getTime())) androidLast = picked;
        if (b === 'linux' && (!linuxLast || t > new Date(linuxLast).getTime())) linuxLast = picked;
      };
      appStats.forEach(consider);
      websiteStats.forEach(consider);
      if (todayData?.rawAppStats) todayData.rawAppStats.forEach(consider);
      if (todayData?.rawWebsiteStats) todayData.rawWebsiteStats.forEach(consider);
      return { windowsLast, iosLast, androidLast, linuxLast };
    }, [appStats, websiteStats, todayData]);

    // Weekly pattern: aggregate by day of week (in hours) - separate Android, iOS, Windows, Linux
    const weeklyPattern = useMemo(() => {
      const dayTotalsIOS: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      const dayTotalsAndroid: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      const dayTotalsWindows: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      const dayTotalsLinux: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      const dayCounts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      
      const addWeekMinutes = (dateRaw: string, platform: string | null | undefined, seconds: number) => {
        const b = screentimeUiPlatform(platform);
        if (!b) return;
        const key = screentimeDateKey(dateRaw);
        if (!key) return;
        const dayOfWeek = getDay(parseISO(key));
        const minutes = Math.round(seconds / 60);
        if (b === 'ios') dayTotalsIOS[dayOfWeek] += minutes;
        else if (b === 'android') dayTotalsAndroid[dayOfWeek] += minutes;
        else if (b === 'windows') dayTotalsWindows[dayOfWeek] += minutes;
        else if (b === 'linux') dayTotalsLinux[dayOfWeek] += minutes;
        dayCounts[dayOfWeek] += 1;
      };

      appStats.forEach((stat) => addWeekMinutes(stat.date, stat.platform, stat.total_time_seconds));
      websiteStats.forEach((stat) => addWeekMinutes(stat.date, stat.platform, stat.total_time_seconds));

      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return dayNames.map((name, idx) => {
        const iosHours = dayCounts[idx] > 0 ? Math.round((dayTotalsIOS[idx] / 60) * 10) / 10 : 0;
        const androidHours = dayCounts[idx] > 0 ? Math.round((dayTotalsAndroid[idx] / 60) * 10) / 10 : 0;
        const windowsHours = dayCounts[idx] > 0 ? Math.round((dayTotalsWindows[idx] / 60) * 10) / 10 : 0;
        const linuxHours = dayCounts[idx] > 0 ? Math.round((dayTotalsLinux[idx] / 60) * 10) / 10 : 0;
        return {
          day: name,
          ios: iosHours,
          android: androidHours,
          windows: windowsHours,
          linux: linuxHours,
          hours: iosHours + androidHours + windowsHours + linuxHours,
          total: dayTotalsIOS[idx] + dayTotalsAndroid[idx] + dayTotalsWindows[idx] + dayTotalsLinux[idx],
        };
      });
    }, [appStats, websiteStats]);


    // Peak hours estimation using timestamps (if available)
    const peakHoursData = useMemo(() => {
      const hourTotals: Record<number, number> = {};
      let hasTimestampData = false;
      
      // Try to estimate from first_seen_at and last_active_at timestamps
      [...appStats, ...websiteStats].forEach(stat => {
        if (stat.first_seen_at || stat.last_active_at) {
          hasTimestampData = true;
          // Use first_seen_at as a proxy for when activity started
          if (stat.first_seen_at) {
            try {
              const date = parseISO(stat.first_seen_at);
              const hour = date.getHours();
              hourTotals[hour] = (hourTotals[hour] || 0) + stat.total_time_seconds;
            } catch {}
          }
          // Also use last_active_at
          if (stat.last_active_at) {
            try {
              const date = parseISO(stat.last_active_at);
              const hour = date.getHours();
              hourTotals[hour] = (hourTotals[hour] || 0) + stat.total_time_seconds;
            } catch {}
          }
        }
      });

      if (!hasTimestampData) return null;

      // Convert to array and format (12-hour format)
      return Array.from({ length: 24 }, (_, i) => {
        let hour12: number;
        let ampm: string;
        
        if (i === 0) {
          hour12 = 12;
          ampm = 'AM';
        } else if (i === 12) {
          hour12 = 12;
          ampm = 'PM';
        } else if (i > 12) {
          hour12 = i - 12;
          ampm = 'PM';
        } else {
          hour12 = i;
          ampm = 'AM';
        }
        
        return {
          hour: i,
          label: `${hour12}:00 ${ampm}`,
          minutes: Math.round((hourTotals[i] || 0) / 60),
        };
      });
    }, [appStats, websiteStats]);

    return (
      <div className="space-y-6 w-full max-w-7xl mx-auto px-3 sm:px-6 pb-28 sm:pb-12">
        {/* Header - Desktop only (mobile header is handled by AppShell) */}
        <div className="hidden md:block">
          <h1 className="text-3xl font-bold tracking-tight">Screen Time</h1>
          <p className="text-muted-foreground">
            Track your digital usage across devices
          </p>
        </div>
        {/* Period Selector - iOS 26 Inline Accordion Dropdown */}
        <div className="flex flex-col items-center justify-center gap-2">
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="liquid-glass-card flex items-center gap-2 px-4 py-2 text-sm font-semibold transition-all select-none border-0 transform-gpu active:scale-98 cursor-pointer"
            >
              <Calendar className="text-primary relative z-10" size={16} />
              <span className="relative z-10">
                {period === 'today'
                  ? 'Today'
                  : period === 'yesterday'
                    ? 'Yesterday'
                    : period === 'week'
                      ? 'This Week'
                      : period === 'month'
                        ? 'This Month'
                        : period === 'lastMonth'
                          ? 'Last Month'
                          : period === '30days'
                            ? 'Last 30 Days'
                            : 'Custom Range'}
              </span>
              <ChevronDown className="text-muted-foreground ms-1 transition-transform duration-200 relative z-10" size={14} style={{ transform: dropdownOpen ? 'rotate(180deg)' : 'none' }} />
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-label="Refresh screentime data"
              className="liquid-glass-card shrink-0 p-2 text-muted-foreground hover:text-foreground active:scale-95 transition-all disabled:opacity-50 border-0 cursor-pointer"
            >
              <RefreshCw size={15} className={cn("relative z-10", isRefreshing && "animate-spin")} />
            </button>
          </div>

          <AnimatePresence>
            {dropdownOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ type: 'spring', duration: 0.3, bounce: 0.1 }}
                className="w-full max-w-xs overflow-hidden"
              >
                <div className="liquid-glass-card mt-2 divide-y divide-border border-0">
                  {(['today', 'yesterday', 'week', 'month', 'lastMonth', '30days', 'custom'] as ViewPeriod[]).map((p, index) => {
                    const isSelected = period === p;
                    const label = p === 'today'
                      ? 'Today'
                      : p === 'yesterday'
                        ? 'Yesterday'
                        : p === 'week'
                          ? 'This Week'
                          : p === 'month'
                            ? 'This Month'
                            : p === 'lastMonth'
                              ? 'Last Month'
                              : p === '30days'
                                ? 'Last 30 Days'
                                : 'Custom Range';
                    
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setPeriod(p);
                          if (p === 'week') setWeekStart(format(startOfWeek(today), 'yyyy-MM-dd'));
                          setDropdownOpen(false);
                        }}
                        className={cn(
                          "w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium transition-colors text-start relative z-10 cursor-pointer bg-transparent border-0",
                          isSelected 
                            ? "text-primary bg-primary/5" 
                            : "text-foreground hover:bg-black/5 dark:hover:bg-foreground/5",
                          index !== 6 && "border-b border-black/[0.04] dark:border-white/[0.04]"
                        )}
                      >
                        <span>{label}</span>
                        {isSelected && <Check className="text-primary" size={16} />}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Custom Range Inputs - iOS Glass Treatment */}
        {period === 'custom' && (
          <div className="liquid-glass-card p-4 flex flex-wrap items-center gap-4 animate-in slide-in-from-top-2 duration-200">
            <div className="flex items-center gap-2">
              <Calendar className="text-primary shrink-0" size={18} />
              <span className="text-sm font-semibold">Custom Range</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-black/15 dark:bg-foreground/5 rounded-lg px-3 py-1.5 border border-border shadow-inner">
                <label htmlFor="screentime-custom-start" className="text-xs text-muted-foreground">Start</label>
                <input
                  id="screentime-custom-start"
                  type="date"
                  value={customStartDate}
                  max={todayStr}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="bg-transparent text-xs font-medium focus:outline-none text-foreground border-0 p-0 cursor-pointer"
                />
              </div>
              <span className="text-muted-foreground text-sm" aria-hidden>–</span>
              <div className="flex items-center gap-2 bg-black/15 dark:bg-foreground/5 rounded-lg px-3 py-1.5 border border-border shadow-inner">
                <label htmlFor="screentime-custom-end" className="text-xs text-muted-foreground">End</label>
                <input
                  id="screentime-custom-end"
                  type="date"
                  value={customEndDate}
                  max={todayStr}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="bg-transparent text-xs font-medium focus:outline-none text-foreground border-0 p-0 cursor-pointer"
                />
              </div>
              <span className="text-xs font-semibold bg-primary/10 text-primary px-3 py-1 rounded-full border border-primary/20">
                {(() => {
                  const lo = customStartDate <= customEndDate ? customStartDate : customEndDate;
                  const hi = customStartDate <= customEndDate ? customEndDate : customStartDate;
                  const n = differenceInCalendarDays(parseISO(hi), parseISO(lo)) + 1;
                  return `${n} day${n === 1 ? '' : 's'}`;
                })()}
              </span>
            </div>
          </div>
        )}

        {/* Tiny indicator: which devices pushed and when (date + time, 12h AM/PM) */}
        {(deviceLastPush.windowsLast || deviceLastPush.androidLast || deviceLastPush.iosLast || deviceLastPush.linuxLast) && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[10px] text-muted-foreground">
            {deviceLastPush.windowsLast && (
              <span title="Windows last synced at this time">
                <span className="font-medium text-foreground/80">Windows</span>
                <span className="opacity-70"> · {(() => {
                  try {
                    return format(new Date(deviceLastPush.windowsLast as string), 'd MMM, h:mm a');
                  } catch {
                    return 'Recent';
                  }
                })()}</span>
              </span>
            )}
            {deviceLastPush.androidLast && (
              <span title="Android last synced at this time">
                <span className="font-medium text-foreground/80">Android</span>
                <span className="opacity-70"> · {(() => {
                  try {
                    return format(new Date(deviceLastPush.androidLast as string), 'd MMM, h:mm a');
                  } catch {
                    return 'Recent';
                  }
                })()}</span>
              </span>
            )}
            {deviceLastPush.iosLast && (
              <span title="iOS last synced at this time">
                <span className="font-medium text-foreground/80">iOS</span>
                <span className="opacity-70"> · {(() => {
                  try {
                    return format(new Date(deviceLastPush.iosLast as string), 'd MMM, h:mm a');
                  } catch {
                    return 'Recent';
                  }
                })()}</span>
              </span>
            )}
            {deviceLastPush.linuxLast && (
              <span title="Linux last synced at this time">
                <span className="font-medium text-foreground/80">Linux</span>
                <span className="opacity-70"> · {(() => {
                  try {
                    return format(new Date(deviceLastPush.linuxLast as string), 'd MMM, h:mm a');
                  } catch {
                    return 'Recent';
                  }
                })()}</span>
              </span>
            )}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="liquid-glass-card p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Monitor className="text-blue-500" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Screen Time</p>
                <p className={cn("text-2xl font-bold tabular-nums", privacyMode && "blur-sm")}>
                  {totalHours > 0 ? `${totalHours}h ${remainingMinutes}m` : `${totalMinutes}m`}
                </p>
              </div>
            </div>
            {activePlatforms.length > 0 && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {activePlatforms.map((p) => {
                  const secs =
                    p === 'android'
                      ? androidSeconds
                      : p === 'ios'
                        ? iosSeconds
                        : p === 'windows'
                          ? windowsSeconds
                          : linuxSeconds;
                  return (
                    <span key={p}>
                      {platformLabel(p)}: {privacyMode ? '•••' : formatDurationMinutes(Math.round(secs / 60))}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div className="liquid-glass-card p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-primary/10">
                <RefreshCw className="text-primary" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Switches</p>
                <p className={cn("text-2xl font-bold tabular-nums", privacyMode && "blur-sm")}>
                  {(() => {
                    try {
                      if (period === 'today') {
                        const switches = todayData?.totalSwitches ?? 0;
                        return switches.toLocaleString('en-US');
                      }
                      // For other periods, sum switches from summaries for the selected date range
                      const total = summariesForDisplay.reduce((sum, s) => sum + (s.total_switches || 0), 0);
                      return total.toLocaleString('en-US');
                    } catch {
                      return '0';
                    }
                  })()}
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {period === 'today'
                ? 'Today'
                : period === 'yesterday'
                  ? 'Yesterday'
                  : period === 'custom'
                    ? displayStart === displayEnd
                      ? format(parseISO(displayStart), 'MMM d, yyyy')
                      : displayStart.slice(0, 4) === displayEnd.slice(0, 4)
                        ? `${format(parseISO(displayStart), 'MMM d')} – ${format(parseISO(displayEnd), 'MMM d, yyyy')}`
                        : `${format(parseISO(displayStart), 'MMM d, yyyy')} – ${format(parseISO(displayEnd), 'MMM d, yyyy')}`
                    : period === 'week'
                      ? 'This week'
                      : period === 'month'
                        ? 'This month'
                        : period === 'lastMonth'
                          ? 'Last month'
                          : 'Last 30 days'}
            </p>
          </div>

          <div className="liquid-glass-card p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-primary/10">
                <TrendingUp className="text-primary" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Top app</p>
                <p className={cn("text-2xl font-bold tabular-nums", privacyMode && "blur-sm")}>
                  {topApps.length > 0
                    ? (() => {
                        const top = topApps[0];
                        return top.hours > 0 ? `${top.hours}h ${top.remainingMinutes}m` : `${top.minutes}m`;
                      })()
                    : '—'}
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {topApps.length > 0 ? topApps[0].app_name : 'No data'}
            </p>
          </div>

          <div className="liquid-glass-card p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Monitor className="text-green-500" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Other apps</p>
                <p className={cn("text-2xl font-bold tabular-nums", privacyMode && "blur-sm")}>
                  {(() => {
                    const otherSeconds = totalSeconds - (topApps.length > 0 ? topApps[0].total_time_seconds : 0);
                    const m = Math.round(otherSeconds / 60);
                    return m > 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
                  })()}
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Rest of your apps
            </p>
          </div>
        </div>

        {/* 7-Day Average */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="liquid-glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">7-Day Average</h2>
              {trend !== 0 && (
                <div className={cn("flex items-center gap-1 text-sm font-medium",
                  trend < 0 ? "text-green-700 dark:text-green-500" : "text-red-700 dark:text-red-500"
                )}>
                  {trend < 0 ? <TrendingDown size={16} /> : <TrendingUp size={16} />}
                  {Math.abs(trend)}% vs previous week
                </div>
              )}
            </div>
            <div className="flex items-baseline gap-2">
              <span className={cn("text-4xl font-bold tabular-nums", privacyMode && "blur-sm")}>
                {Math.floor(avg7Days / 60)}h {avg7Days % 60}m
              </span>
              <span className="text-muted-foreground">per day</span>
            </div>
          </div>

          <div className="liquid-glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">7-Day Avg Switches</h2>
            </div>
            <div className="flex items-baseline gap-2">
              <span className={cn("text-4xl font-bold tabular-nums", privacyMode && "blur-sm")}>
                {avgSwitches7Days.toLocaleString('en-US')}
              </span>
              <span className="text-muted-foreground">per day</span>
            </div>
            {period === 'today' && (todayData?.totalSwitches || 0) > 0 && (
              <p className="text-sm text-muted-foreground mt-2">
                Today: {(todayData?.totalSwitches || 0).toLocaleString('en-US')} switches
              </p>
            )}
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Daily usage: bar chart for detected active devices */}
          {chartData.length > 0 && activePlatforms.length > 0 && (
            <div className="liquid-glass-card p-5">
              <h2 className="text-lg font-semibold mb-4">
                {activePlatforms.length > 1 ? 'Daily usage by device' : 'Daily usage'}
              </h2>
              <p className="text-sm text-muted-foreground mb-2">Minutes per day ({activePlatformsLabel})</p>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                  <XAxis dataKey="dateLabel" tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-popover)',
                      borderColor: 'var(--color-border)',
                      borderRadius: '12px',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                    }}
                    cursor={false}
                    formatter={(value, name) => [formatDurationMinutes(Number(value) ?? 0), platformLabel(String(name ?? ''))]}
                    itemStyle={{ color: 'var(--color-foreground)' }}
                    labelStyle={{ color: 'var(--color-muted-foreground)' }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.dateLabel}
                  />
                  {activePlatforms.length > 1 && <Legend formatter={(value) => platformLabel(value)} />}
                  {hasPlatform('android') && <Bar dataKey="android" name="android" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={false} />}
                  {hasPlatform('ios') && <Bar dataKey="ios" name="ios" fill="#a78bfa" radius={[4, 4, 0, 0]} isAnimationActive={false} />}
                  {hasPlatform('windows') && <Bar dataKey="windows" name="windows" fill="#3b82f6" radius={[4, 4, 0, 0]} isAnimationActive={false} />}
                  {hasPlatform('linux') && <Bar dataKey="linux" name="linux" fill="#f59e0b" radius={[4, 4, 0, 0]} isAnimationActive={false} />}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Usage trend: area series for detected active devices */}
          {chartData.length > 0 && activePlatforms.length > 0 && (
            <div className="liquid-glass-card p-5">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    {activePlatforms.length > 1 ? 'Usage trend (cross-platform)' : 'Usage trend'}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {activePlatforms.length > 1
                      ? `Minutes per day — compare across ${activePlatformsLabel}`
                      : `Minutes per day on ${activePlatformsLabel}`}
                  </p>
                </div>
                {period === 'week' && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setWeekStart(format(subWeeks(parseISO(weekStart), 1), 'yyyy-MM-dd'))}
                      className="p-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors"
                      aria-label="Previous week"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <span className="text-sm text-muted-foreground min-w-[140px] text-center">
                      {format(parseISO(weekStart), 'd MMM')} – {format(endOfWeek(parseISO(weekStart)), 'd MMM yyyy')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setWeekStart(format(addWeeks(parseISO(weekStart), 1), 'yyyy-MM-dd'))}
                      disabled={addWeeks(parseISO(weekStart), 1) > today}
                      className="p-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors disabled:opacity-50 disabled:pointer-events-none"
                      aria-label="Next week"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </div>
                )}
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorWindows" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorAndroid" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorIos" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#a78bfa" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorLinux" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                  <XAxis dataKey="dateLabel" tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-popover)',
                      borderColor: 'var(--color-border)',
                      borderRadius: '12px',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                    }}
                    cursor={false}
                    formatter={(value, name) => [formatDurationMinutes(Number(value) ?? 0), platformLabel(String(name ?? ''))]}
                    itemStyle={{ color: 'var(--color-foreground)' }}
                    labelStyle={{ color: 'var(--color-muted-foreground)' }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.dateLabel}
                  />
                  {activePlatforms.length > 1 && <Legend formatter={(value) => platformLabel(value)} />}
                  {hasPlatform('android') && <Area type="monotone" dataKey="android" name="android" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} fillOpacity={1} fill="url(#colorAndroid)" connectNulls isAnimationActive={false} />}
                  {hasPlatform('ios') && <Area type="monotone" dataKey="ios" name="ios" stroke="#a78bfa" strokeWidth={2} dot={{ r: 3 }} fillOpacity={1} fill="url(#colorIos)" connectNulls isAnimationActive={false} />}
                  {hasPlatform('windows') && <Area type="monotone" dataKey="windows" name="windows" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} fillOpacity={1} fill="url(#colorWindows)" connectNulls isAnimationActive={false} />}
                  {hasPlatform('linux') && <Area type="monotone" dataKey="linux" name="linux" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} fillOpacity={1} fill="url(#colorLinux)" connectNulls isAnimationActive={false} />}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Category Breakdown */}
          {categoryBreakdown.length > 0 && (
            <div className="liquid-glass-card p-5 lg:col-span-2">
              <h2 className="text-lg font-semibold mb-2">Time by Category</h2>
              <p className="text-sm text-muted-foreground mb-5">
                Breakdown of screen time by app category ({formatDurationMinutes(categoryBreakdown.reduce((sum, c) => sum + c.totalMinutes, 0))} total)
              </p>
              <div className="space-y-4">
                {categoryBreakdown.map((cat, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold" data-no-translate>{cat.category}</span>
                        <span className="text-xs text-muted-foreground">({cat.percentage}%)</span>
                      </div>
                      <span className="font-semibold tabular-nums text-muted-foreground">
                        {cat.totalHours > 0 ? `${Math.floor(cat.totalMinutes / 60)}h ${cat.totalMinutes % 60}m` : `${cat.totalMinutes}m`}
                      </span>
                    </div>
                    {/* Progress Bar */}
                    <div className="h-2 w-full rounded-full bg-foreground/5 overflow-hidden relative border border-border">
                      {(() => {
                        const denom = Math.max(1, cat.totalMinutes);
                        const meta: Record<ScreentimeUiPlatform, { minutes: number; colorClass: string }> = {
                          android: { minutes: cat.androidMinutes, colorClass: 'bg-emerald-500' },
                          ios: { minutes: cat.iosMinutes, colorClass: 'bg-primary/40' },
                          windows: { minutes: cat.windowsMinutes, colorClass: 'bg-primary' },
                          linux: { minutes: cat.linuxMinutes, colorClass: 'bg-amber-500' },
                        };
                        let offsetPct = 0;
                        return activePlatforms.map((p, sIdx) => {
                          const widthPct = (meta[p].minutes / denom) * cat.percentage;
                          const leftPct = offsetPct;
                          offsetPct += widthPct;
                          return (
                            <div
                              key={p}
                              className={cn(
                                'h-full absolute top-0 transition-all duration-500',
                                meta[p].colorClass,
                                sIdx === 0 && 'rounded-s-full',
                                sIdx === activePlatforms.length - 1 && 'rounded-e-full'
                              )}
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            />
                          );
                        });
                      })()}
                    </div>
                    {/* Device Details Subtext (only when multiple devices are active) */}
                    {activePlatforms.length > 1 && (
                      <div className="flex flex-wrap justify-between gap-2 text-[10px] text-muted-foreground/80 px-0.5">
                        {activePlatforms.map((p) => {
                          const mins =
                            p === 'android'
                              ? cat.androidMinutes
                              : p === 'ios'
                                ? cat.iosMinutes
                                : p === 'windows'
                                  ? cat.windowsMinutes
                                  : cat.linuxMinutes;
                          return (
                            <span key={p}>
                              {platformLabel(p)}: {formatDurationMinutes(mins)}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Weekly Pattern */}
          {weeklyPattern.some(d => d.hours > 0) && activePlatforms.length > 0 && (
            <div className="liquid-glass-card p-5 lg:col-span-2">
              <h2 className="text-lg font-semibold mb-4">Weekly Pattern</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Average hours per day of week ({activePlatforms.length > 1 ? activePlatforms.map((p) => platformLabel(p)).join(' vs ') : activePlatformsLabel})
              </p>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={weeklyPattern}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                  <XAxis dataKey="day" interval={0} angle={-35} textAnchor="end" height={56} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--color-popover)', 
                      borderColor: 'var(--color-border)',
                      borderRadius: '12px',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                    }}
                    cursor={false}
                    formatter={(value, name) => [formatDurationMinutes(Math.round((typeof value === 'number' ? value : 0) * 60)), platformLabel(String(name ?? ''))]}
                    itemStyle={{ color: 'var(--color-foreground)' }}
                    labelStyle={{ color: 'var(--color-muted-foreground)' }}
                  />
                  {activePlatforms.length > 1 && <Legend formatter={(value) => platformLabel(value)} />}
                  {hasPlatform('android') && <Bar dataKey="android" name="android" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={false} />}
                  {hasPlatform('ios') && <Bar dataKey="ios" name="ios" fill="#a78bfa" radius={[4, 4, 0, 0]} isAnimationActive={false} />}
                  {hasPlatform('windows') && <Bar dataKey="windows" name="windows" fill="#3b82f6" radius={[4, 4, 0, 0]} isAnimationActive={false} />}
                  {hasPlatform('linux') && <Bar dataKey="linux" name="linux" fill="#f59e0b" radius={[4, 4, 0, 0]} isAnimationActive={false} />}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Peak Hours */}
          {peakHoursData ? (
            <div className="liquid-glass-card p-5 lg:col-span-2">
              <h2 className="text-lg font-semibold mb-4">Peak Hours</h2>
              <p className="text-sm text-muted-foreground mb-4">Estimated based on activity timestamps</p>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={peakHoursData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                  <XAxis dataKey="label" interval="preserveStartEnd" minTickGap={16} tickFormatter={(v: string) => v.replace(':00', '')} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--color-popover)', 
                      borderColor: 'var(--color-border)',
                      borderRadius: '12px',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                    }}
                    cursor={false}
                    formatter={(value) => [`${typeof value === 'number' ? value : 0}m`, 'Minutes']}
                    itemStyle={{ color: 'var(--color-foreground)' }}
                    labelStyle={{ color: 'var(--color-muted-foreground)' }}
                  />
                  <Bar dataKey="minutes" fill="#8b5cf6" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
              <p className="text-xs text-muted-foreground mt-2">
                Note: For accurate hourly data, enable hourly tracking in your PC app
              </p>
            </div>
          ) : (
            <div className="liquid-glass-card p-5 lg:col-span-2">
              <h2 className="text-lg font-semibold mb-2">Peak Hours</h2>
              <p className="text-sm text-muted-foreground">
                Hourly data not available. Enable hourly tracking in your PC tracker to see peak usage hours throughout the day.
              </p>
            </div>
          )}
        </div>

        {/* Apps (with source/platform) — See more shows all */}
        {allAppsSorted.length > 0 && (
          <div className="liquid-glass-card overflow-hidden">
            <div className="p-6 border-b border-border space-y-4 bg-transparent">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-lg font-semibold">Apps</h2>
                  <p className="text-sm text-muted-foreground">
                    {activePlatforms.length > 1 ? `Source (${activePlatformsLabel}) shown per app` : `Tracked on ${activePlatformsLabel}`}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Wrong category? Fix it</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Platform filter — only shown when this account has logs from 2+ device platforms */}
                  {activePlatforms.length > 1 && (
                    <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1 overflow-x-auto max-w-full">
                      {(['all', ...activePlatforms] as const).map((pf) => (
                        <button
                          key={pf}
                          type="button"
                          onClick={() => setPlatformFilter(pf)}
                          className={cn(
                            'px-3 py-1.5 text-sm font-medium rounded-md transition-colors shrink-0',
                            effectivePlatformFilter === pf
                              ? 'bg-primary text-primary-foreground'
                              : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                          )}
                        >
                          {pf === 'all' ? 'All' : platformLabel(pf)}
                        </button>
                      ))}
                    </div>
                  )}
                  {reviewCount > 0 && (
                    <button
                      type="button"
                      aria-pressed={needsReviewOnly}
                      onClick={() => setNeedsReviewOnly((v) => !v)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                        needsReviewOnly
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary'
                      )}
                    >
                      <span>Needs review</span>
                      <span
                        data-no-translate
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-xs tabular-nums',
                          needsReviewOnly
                            ? 'bg-primary-foreground/20 text-primary-foreground'
                            : 'bg-secondary text-secondary-foreground'
                        )}
                      >
                        {reviewCount}
                      </span>
                    </button>
                  )}
                  {!reviewingOnly && appsFilteredBySearch.length > INITIAL_APPS_SHOWN && (
                    <button
                      type="button"
                      onClick={() => setShowAllApps((v) => !v)}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      {showAllApps ? 'Show less' : `See all apps (${appsFilteredBySearch.length})`}
                    </button>
                  )}
                </div>
              </div>
              {/* App search */}
              <div className="relative">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={18} />
                <input
                  type="search"
                  placeholder="Search apps or category..."
                  value={appSearchQuery}
                  onChange={(e) => setAppSearchQuery(e.target.value)}
                  className={cn(
                    'w-full ps-9 py-2 rounded-lg border border-border bg-background text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary',
                    appSearchQuery ? 'pe-9' : 'pe-4'
                  )}
                />
                {appSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setAppSearchQuery('')}
                    className="absolute end-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground rounded"
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-col bg-transparent">
              {appsToShow.length > 0 ? appsToShow.map((app, idx) => {
                const isLast = idx === appsToShow.length - 1;
                return (
                  <div
                    key={idx}
                    role="button"
                    tabIndex={0}
                    onClick={() => openCategoryPicker(app)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openCategoryPicker(app);
                      }
                    }}
                    className="flex items-center gap-3.5 px-4 bg-transparent hover:bg-foreground/5 active:bg-foreground/5 transition-all select-none cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 my-3.5">
                      <Monitor size={18} className="text-primary" />
                    </div>
                    <div className={cn(
                      "flex-1 flex items-center justify-between min-w-0 py-3.5",
                      !isLast && "border-b border-border"
                    )}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium truncate text-[15px]">{app.app_name}</p>
                          {activePlatforms.length > 1 && app.platformLabel && (
                            <span className="inline-flex items-center rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground shrink-0">
                              {app.platformLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          <span data-no-translate>{categoryLabel(app.category, lang)}</span>
                          {app.category_confidence > 0 && app.category_confidence < 0.7 && (
                            <span className="ms-1.5 inline-flex items-center rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400 align-middle">
                              Guess
                            </span>
                          )}
                          {screentimeUiPlatform(app.platform) !== 'ios' && ` · ${app.session_count} sessions`}
                        </p>
                      </div>
                      <div className="text-end flex-shrink-0 ms-4">
                        <p className={cn('font-bold tabular-nums text-[15px]', privacyMode && 'blur-sm')}>
                          {app.hours > 0 ? `${app.hours}h ${app.remainingMinutes}m` : `${app.minutes}m`}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              }) : (
                <div className="p-8 text-center text-muted-foreground text-sm">
                  No apps match &quot;{appSearchQuery}&quot;. Try another search or clear the filter.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Top Websites (with source/platform) */}
        {topWebsites.length > 0 && (
          <div className="liquid-glass-card overflow-hidden">
            <div className="p-6 border-b border-border bg-transparent">
              <h2 className="text-lg font-semibold">Top Websites</h2>
              <p className="text-sm text-muted-foreground">
                {activePlatforms.length > 1 ? `Source (${activePlatformsLabel}) shown per site` : `Tracked on ${activePlatformsLabel}`}
              </p>
            </div>
            <div className="flex flex-col bg-transparent">
              {topWebsites.map((site, idx) => {
                const isLast = idx === topWebsites.length - 1;
                return (
                  <div key={idx} className="flex items-center gap-3.5 px-4 bg-transparent hover:bg-foreground/5 active:bg-foreground/5 transition-all select-none">
                    {site.favicon_url ? (
                      <img
                        src={site.favicon_url}
                        alt=""
                        className="w-10 h-10 rounded-lg flex-shrink-0 my-3.5"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center flex-shrink-0 my-3.5">
                        <Globe size={18} className="text-green-500" />
                      </div>
                    )}
                    <div className={cn(
                      "flex-1 flex items-center justify-between min-w-0 py-3.5",
                      !isLast && "border-b border-border"
                    )}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium truncate text-[15px]">{site.domain}</p>
                          {site.platformLabel && (
                            <span className="inline-flex items-center rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground shrink-0">
                              {site.platformLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{site.session_count} sessions</p>
                      </div>
                      <div className="text-end flex-shrink-0 ms-4">
                        <p className={cn('font-bold tabular-nums text-[15px]', privacyMode && 'blur-sm')}>
                          {site.hours > 0 ? `${site.hours}h ${site.remainingMinutes}m` : `${site.minutes}m`}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Insights — at the end */}
        {!isLoading && (totalSeconds > 0 || summariesForDisplay.length > 0) && (
          <div className="liquid-glass-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb className="text-amber-500" size={20} />
              <h2 className="text-lg font-semibold">Insights</h2>
            </div>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {totalMinutes > 0 && (
                <li>
                  <span className="font-medium text-foreground">Total screen time</span> in this period:{' '}
                  {formatDurationMinutes(totalMinutes)}
                  {activePlatforms.length > 1 && (
                    <>
                      {' '}({activePlatforms
                        .map((p) => {
                          const secs =
                            p === 'android'
                              ? androidSeconds
                              : p === 'ios'
                                ? iosSeconds
                                : p === 'windows'
                                  ? windowsSeconds
                                  : linuxSeconds;
                          return `${platformLabel(p)}: ${formatDurationMinutes(Math.round(secs / 60))}`;
                        })
                        .join(', ')})
                    </>
                  )}
                  {activePlatforms.length === 1 && ` on ${platformLabel(activePlatforms[0])}`}.
                </li>
              )}
              {topApps.length > 0 && (
                <li>
                  <span className="font-medium text-foreground">Top app</span>: {topApps[0].app_name}
                  {activePlatforms.length > 1 && topApps[0].platformLabel && (
                    <span className="ms-1 inline-flex items-center rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground">
                      {topApps[0].platformLabel}
                    </span>
                  )}{' '}
                  — {topApps[0].hours > 0 ? `${topApps[0].hours}h ${topApps[0].remainingMinutes}m` : `${topApps[0].minutes}m`}.
                </li>
              )}
              {activePlatforms.length > 1 && totalSeconds > 0 && (
                <li>
                  <span className="font-medium text-foreground">Most used device</span> in this period:{' '}
                  {(() => {
                    const totals: Array<{ p: ScreentimeUiPlatform; secs: number }> = activePlatforms.map((p) => ({
                      p,
                      secs:
                        p === 'android'
                          ? androidSeconds
                          : p === 'ios'
                            ? iosSeconds
                            : p === 'windows'
                              ? windowsSeconds
                              : linuxSeconds,
                    }));
                    totals.sort((a, b) => b.secs - a.secs);
                    return platformLabel(totals[0].p);
                  })()}.
                </li>
              )}
              {trend !== 0 && (
                <li>
                  <span className="font-medium text-foreground">7-day trend</span>: {trend > 0 ? 'up' : 'down'} {Math.abs(trend)}% vs previous week.
                </li>
              )}
              {summariesForDisplay.reduce((s, x) => s + (x.total_switches || 0), 0) > 0 && (
                <li>
                  <span className="font-medium text-foreground">App switches</span> in this period: {summariesForDisplay.reduce((s, x) => s + (x.total_switches || 0), 0).toLocaleString('en-US')}.
                </li>
              )}
            </ul>
          </div>
        )}

        {isLoading && (
          <SectionLoader label="Loading screentime data..." />
        )}

        {!isLoading && topApps.length === 0 && topWebsites.length === 0 && (
          <div className="liquid-glass-card rounded-2xl p-6 space-y-5">
            <div className="text-center space-y-3">
              <Monitor className="mx-auto text-primary opacity-80" size={38} />
              <div className="space-y-1.5 max-w-sm mx-auto">
                <p className="text-base font-semibold text-foreground">See where your hours actually go</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  No screen time is logged for this period yet. Connect your phone, browser, or PC below in one tap — no manual IDs needed.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Link to="/settings?section=goals">
                  <Button size="sm" variant="outline">Set Screen Limit</Button>
                </Link>
                <Link to="/habits">
                  <Button size="sm" variant="ghost">Start a Detox Habit</Button>
                </Link>
              </div>
            </div>
            <DeviceSyncHub compact />
          </div>
        )}
        <CategoryPickerModal app={pickerApp} onClose={() => setPickerApp(null)} />
      </div>
    );
  }
