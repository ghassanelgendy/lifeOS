import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { ScreentimeAppStat, ScreentimeWebsiteStat, ScreentimeDailySummary } from '../types/schema';
import { format, subDays } from 'date-fns';
import { screentimeDateKey } from '../lib/screentimePlatform';
import { effectiveCategory } from '../lib/screentimeCategory';
import { useAuth } from './useAuth';
import {
  idbSaveScreentimeAppStats,
  idbGetScreentimeAppStats,
  idbSaveScreentimeWebsiteStats,
  idbGetScreentimeWebsiteStats,
  idbSaveScreentimeDailySummaries,
  idbGetScreentimeDailySummaries,
} from '../db/indexedDb';

const QUERY_KEY = ['screentime'];

/** PostgREST returns at most ~1000 rows per request; paginate so totals (e.g. Windows day sum) are not truncated. */
const PAGE_SIZE = 1000;

function isPcLockApp(stat: Pick<ScreentimeAppStat, 'app_name' | 'source' | 'platform'>): boolean {
  const appName = (stat.app_name || '').trim().toLowerCase();
  const source = (stat.source || '').trim().toLowerCase();
  const platform = (stat.platform || '').trim().toLowerCase();
  const isPc = source === 'pc' || platform === 'windows' || platform === 'macos' || platform === 'linux';
  return isPc && appName === 'lockapp';
}

function isBrowserApp(stat: Pick<ScreentimeAppStat, 'app_name'>): boolean {
  const appName = (stat.app_name || '').trim().toLowerCase();
  const BROWSER_APP_NAMES = ['safari', 'chrome', 'msedge', 'firefox', 'browser', 'opera', 'brave', 'arc'];
  return BROWSER_APP_NAMES.some(b => appName.includes(b));
}

async function fetchAllAppStats(userId: string, startDate: string, endDate: string): Promise<ScreentimeAppStat[]> {
  const { data, count, error } = await supabase
    .from('screentime_daily_app_stats')
    .select('id, date, source, platform, app_name, category, total_time_seconds, session_count, first_seen_at, last_seen_at, last_active_at, updated_at', { count: 'exact' })
    .eq('user_id', userId)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: true })
    .order('id', { ascending: true })
    .range(0, PAGE_SIZE - 1);
  if (error) throw error;
  if (!data?.length) return [];
  
  const all: ScreentimeAppStat[] = [...(data as ScreentimeAppStat[])];
  
  if (count && count > PAGE_SIZE) {
    const promises = [];
    for (let from = PAGE_SIZE; from < count; from += PAGE_SIZE) {
      promises.push(
        supabase
          .from('screentime_daily_app_stats')
          .select('id, date, source, platform, app_name, category, total_time_seconds, session_count, first_seen_at, last_seen_at, last_active_at, updated_at')
          .eq('user_id', userId)
          .gte('date', startDate)
          .lte('date', endDate)
          .order('date', { ascending: true })
          .order('id', { ascending: true })
          .range(from, from + PAGE_SIZE - 1)
      );
    }
    const results = await Promise.all(promises);
    for (const res of results) {
      if (res.error) throw res.error;
      if (res.data) all.push(...(res.data as ScreentimeAppStat[]));
    }
  }
  
  return all
    .filter((stat) => !isPcLockApp(stat) && !isBrowserApp(stat))
    .map((s) => ({ ...s, category: effectiveCategory(s.app_name, s.category) }));
}

async function fetchAllWebsiteStats(userId: string, startDate: string, endDate: string): Promise<ScreentimeWebsiteStat[]> {
  const { data, count, error } = await supabase
    .from('screentime_daily_website_stats')
    .select('id, date, source, platform, domain, favicon_url, total_time_seconds, session_count, first_seen_at, last_seen_at, last_active_at, updated_at', { count: 'exact' })
    .eq('user_id', userId)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: true })
    .order('id', { ascending: true })
    .range(0, PAGE_SIZE - 1);
  if (error) throw error;
  if (!data?.length) return [];
  
  const all: ScreentimeWebsiteStat[] = [...(data as ScreentimeWebsiteStat[])];
  
  if (count && count > PAGE_SIZE) {
    const promises = [];
    for (let from = PAGE_SIZE; from < count; from += PAGE_SIZE) {
      promises.push(
        supabase
          .from('screentime_daily_website_stats')
          .select('id, date, source, platform, domain, favicon_url, total_time_seconds, session_count, first_seen_at, last_seen_at, last_active_at, updated_at')
          .eq('user_id', userId)
          .gte('date', startDate)
          .lte('date', endDate)
          .order('date', { ascending: true })
          .order('id', { ascending: true })
          .range(from, from + PAGE_SIZE - 1)
      );
    }
    const results = await Promise.all(promises);
    for (const res of results) {
      if (res.error) throw res.error;
      if (res.data) all.push(...(res.data as ScreentimeWebsiteStat[]));
    }
  }
  
  return all;
}

async function fetchAllDailySummaries(userId: string, startDate: string, endDate: string): Promise<ScreentimeDailySummary[]> {
  const { data, count, error } = await supabase
    .from('screentime_daily_summary')
    .select('id, date, source, platform, total_switches, total_apps', { count: 'exact' })
    .eq('user_id', userId)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: true })
    .order('id', { ascending: true })
    .range(0, PAGE_SIZE - 1);
  if (error) throw error;
  if (!data?.length) return [];
  
  const all: ScreentimeDailySummary[] = [...(data as ScreentimeDailySummary[])];
  
  if (count && count > PAGE_SIZE) {
    const promises = [];
    for (let from = PAGE_SIZE; from < count; from += PAGE_SIZE) {
      promises.push(
        supabase
          .from('screentime_daily_summary')
          .select('id, date, source, platform, total_switches, total_apps')
          .eq('user_id', userId)
          .gte('date', startDate)
          .lte('date', endDate)
          .order('date', { ascending: true })
          .order('id', { ascending: true })
          .range(from, from + PAGE_SIZE - 1)
      );
    }
    const results = await Promise.all(promises);
    for (const res of results) {
      if (res.error) throw res.error;
      if (res.data) all.push(...(res.data as ScreentimeDailySummary[]));
    }
  }
  
  return all;
}

// Get app stats for a date range
export function useScreentimeAppStats(startDate: string, endDate: string) {
  const { user } = useAuth();
  const today = format(new Date(), 'yyyy-MM-dd');
  const isTodayOnly = startDate === endDate && startDate === today;

  return useQuery<ScreentimeAppStat[]>({
    queryKey: [...QUERY_KEY, 'apps', startDate, endDate, user?.id],
    queryFn: async (): Promise<ScreentimeAppStat[]> => {
      if (!user?.id) return [];
      try {
        const stats = await fetchAllAppStats(user.id, startDate, endDate);
        void idbSaveScreentimeAppStats(stats);
        return stats;
      } catch {
        const local = await idbGetScreentimeAppStats();
        return (local as ScreentimeAppStat[])
          .filter((s) => s.date >= startDate && s.date <= endDate)
          .map((s) => ({ ...s, category: effectiveCategory(s.app_name, s.category) }));
      }
    },
    enabled: !!user?.id,
    staleTime: isTodayOnly ? 1000 * 60 * 15 : 1000 * 60 * 30, // 15 minutes for today, 30 minutes for history
    refetchInterval: false, // Rely on manual refresh/focus
    refetchIntervalInBackground: false, // Never refetch in background
  });
}

// Get website stats for a date range
export function useScreentimeWebsiteStats(startDate: string, endDate: string) {
  const { user } = useAuth();
  const today = format(new Date(), 'yyyy-MM-dd');
  const isTodayOnly = startDate === endDate && startDate === today;

  return useQuery<ScreentimeWebsiteStat[]>({
    queryKey: [...QUERY_KEY, 'websites', startDate, endDate, user?.id],
    queryFn: async (): Promise<ScreentimeWebsiteStat[]> => {
      if (!user?.id) return [];
      try {
        const stats = await fetchAllWebsiteStats(user.id, startDate, endDate);
        void idbSaveScreentimeWebsiteStats(stats);
        return stats;
      } catch {
        const local = await idbGetScreentimeWebsiteStats();
        return (local as ScreentimeWebsiteStat[]).filter((w) => w.date >= startDate && w.date <= endDate);
      }
    },
    enabled: !!user?.id,
    staleTime: isTodayOnly ? 1000 * 60 * 15 : 1000 * 60 * 30, // 15 minutes for today, 30 minutes for history
    refetchInterval: false, // Rely on manual refresh/focus
    refetchIntervalInBackground: false, // Never refetch in background
  });
}

// Get daily summaries (switches) for a date range
export function useScreentimeDailySummaries(startDate: string, endDate: string) {
  const { user } = useAuth();
  const today = format(new Date(), 'yyyy-MM-dd');
  const isTodayOnly = startDate === endDate && startDate === today;

  return useQuery<ScreentimeDailySummary[]>({
    queryKey: [...QUERY_KEY, 'summaries', startDate, endDate, user?.id],
    queryFn: async (): Promise<ScreentimeDailySummary[]> => {
      if (!user?.id) return [];
      try {
        const sum = await fetchAllDailySummaries(user.id, startDate, endDate);
        void idbSaveScreentimeDailySummaries(sum);
        return sum;
      } catch {
        const local = await idbGetScreentimeDailySummaries();
        return (local as ScreentimeDailySummary[]).filter((s) => s.date >= startDate && s.date <= endDate);
      }
    },
    enabled: !!user?.id,
    staleTime: isTodayOnly ? 1000 * 60 * 15 : 1000 * 60 * 30, // 15 minutes for today, 30 minutes for history
    refetchInterval: false, // Rely on manual refresh/focus
    refetchIntervalInBackground: false, // Never refetch in background
  });
}

// Get today's screentime summary
export function useTodayScreentime() {
  const today = format(new Date(), 'yyyy-MM-dd');
  const startDate = format(subDays(new Date(), 14), 'yyyy-MM-dd');
  
  const { data: allAppStats = [] } = useScreentimeAppStats(startDate, today);
  const { data: allWebsiteStats = [] } = useScreentimeWebsiteStats(startDate, today);
  const { data: allSummaries = [] } = useScreentimeDailySummaries(startDate, today);

  // Filter for today in-memory
  const appStats = allAppStats.filter(s => screentimeDateKey(s.date) === today);
  const websiteStats = allWebsiteStats.filter(s => screentimeDateKey(s.date) === today);
  const summaries = allSummaries.filter(s => screentimeDateKey(s.date) === today);

  
  // Aggregate apps by name first (to avoid double-counting)
  const aggregatedApps = appStats.reduce((acc, stat) => {
    const existing = acc.find(a => a.app_name === stat.app_name);
    if (existing) {
      existing.total_time_seconds += stat.total_time_seconds;
      existing.session_count += stat.session_count;
    } else {
      acc.push({ ...stat });
    }
    return acc;
  }, [] as ScreentimeAppStat[]);
  
  // Aggregate websites by domain first (to avoid double-counting)
  const aggregatedWebsites = websiteStats.reduce((acc, stat) => {
    const existing = acc.find(w => w.domain === stat.domain);
    if (existing) {
      existing.total_time_seconds += stat.total_time_seconds;
      existing.session_count += stat.session_count;
    } else {
      acc.push({ ...stat });
    }
    return acc;
  }, [] as ScreentimeWebsiteStat[]);
  
  const BROWSER_APP_NAMES = ['safari', 'chrome', 'msedge', 'firefox', 'browser', 'opera', 'brave', 'arc'];
  const isBrowserApp = (name: string) => BROWSER_APP_NAMES.some(b => (name || '').toLowerCase().includes(b));
  const hasBrowserApp = aggregatedApps.some(a => isBrowserApp(a.app_name));

  // Compute total web browsing seconds (from website stats or browser apps)
  const websiteSeconds = aggregatedWebsites.reduce((sum, stat) => sum + stat.total_time_seconds, 0);

  // App + domain rows (deduplicated to avoid double counting browser and website times)
  const totalSeconds =
    aggregatedApps.reduce((sum, stat) => sum + stat.total_time_seconds, 0) +
    (hasBrowserApp ? 0 : websiteSeconds);
  
  const totalMinutes = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  
  // Top apps (by time) - already aggregated
  const topApps = aggregatedApps
    .sort((a, b) => b.total_time_seconds - a.total_time_seconds)
    .slice(0, 5);
  
  // Top websites - already aggregated
  const topWebsites = aggregatedWebsites
    .sort((a, b) => b.total_time_seconds - a.total_time_seconds)
    .slice(0, 5);
  
  // Calculate total switches for today (sum across all sources/devices)
  const totalSwitches = summaries.reduce((sum, s) => sum + (s.total_switches || 0), 0);

  // Separate non-browser native PC vs Phone apps, plus unified Web browsing
  let pcNonBrowserSeconds = 0;
  let phoneNonBrowserSeconds = 0;
  let webBrowsingSeconds = 0;

  for (const stat of aggregatedApps) {
    const src = (stat.source || '').toLowerCase();
    const pf = (stat.platform || '').toLowerCase();
    const isMobile = src === 'mobile' || pf === 'ios' || pf === 'android';
    const isBrowser = isBrowserApp(stat.app_name);

    if (isBrowser) {
      webBrowsingSeconds += stat.total_time_seconds || 0;
    } else if (isMobile) {
      phoneNonBrowserSeconds += stat.total_time_seconds || 0;
    } else {
      pcNonBrowserSeconds += stat.total_time_seconds || 0;
    }
  }

  // If website stats were logged directly (extension/web clipper/pwa without wrapper) and not counted in browser apps:
  if (!hasBrowserApp) {
    webBrowsingSeconds += websiteSeconds;
  }

  const pcMinutes = Math.round(pcNonBrowserSeconds / 60);
  const phoneMinutes = Math.round(phoneNonBrowserSeconds / 60);
  const webMinutes = Math.round(webBrowsingSeconds / 60);

  return {
    totalMinutes,
    totalHours: hours,
    remainingMinutes: minutes,
    totalSeconds,
    pcMinutes,
    phoneMinutes,
    webMinutes,
    otherMinutes: 0,
    topApps,
    topWebsites,
    appCount: appStats.length,
    websiteCount: websiteStats.length,
    totalSwitches,
    rawAppStats: appStats,
    rawWebsiteStats: websiteStats,
    dailySummaries: summaries,
    recentAppStats: allAppStats,
    recentWebsiteStats: allWebsiteStats,
    recentSummaries: allSummaries,
  };
}

// Get screentime metrics for last N days
export function useScreentimeMetrics(days: number = 30) {
  // Ensure we fetch at least 14 days so we can calculate the 7-day trend (last 7 days vs previous 7 days)
  const queryDays = Math.max(14, days);
  const endDate = format(new Date(), 'yyyy-MM-dd');
  const startDate = format(subDays(new Date(), queryDays), 'yyyy-MM-dd');
  
  const { data: appStats = [], isLoading: appsLoading } = useScreentimeAppStats(startDate, endDate);
  const { data: websiteStats = [], isLoading: websitesLoading } = useScreentimeWebsiteStats(startDate, endDate);
  const { data: summaries = [], isLoading: summariesLoading } = useScreentimeDailySummaries(startDate, endDate);
  
  // Group by date (topApp/otherApps = split of app time for charts; no apps vs websites)
  const dailyStats = new Map<string, { apps: number; websites: number; total: number; switches: number; topApp: number; otherApps: number }>();
  
  // Aggregate by date and app_name/domain to avoid double-counting
  const dailyAppAggregates = new Map<string, Map<string, number>>();
  const dailyWebsiteAggregates = new Map<string, Map<string, number>>();
  
  appStats.forEach(stat => {
    const dayKey = screentimeDateKey(stat.date);
    if (!dayKey) return;
    if (!dailyAppAggregates.has(dayKey)) {
      dailyAppAggregates.set(dayKey, new Map());
    }
    const appMap = dailyAppAggregates.get(dayKey)!;
    const current = appMap.get(stat.app_name) || 0;
    appMap.set(stat.app_name, current + stat.total_time_seconds);
  });
  
  websiteStats.forEach(stat => {
    const dayKey = screentimeDateKey(stat.date);
    if (!dayKey) return;
    if (!dailyWebsiteAggregates.has(dayKey)) {
      dailyWebsiteAggregates.set(dayKey, new Map());
    }
    const websiteMap = dailyWebsiteAggregates.get(dayKey)!;
    const current = websiteMap.get(stat.domain) || 0;
    websiteMap.set(stat.domain, current + stat.total_time_seconds);
  });
  
  // Pre-calculate which dates have browser apps
  const browserDates = new Set<string>();
  appStats.forEach(stat => {
    const dayKey = screentimeDateKey(stat.date);
    const BROWSER_APP_NAMES = ['safari', 'chrome', 'msedge', 'firefox', 'browser', 'opera', 'brave', 'arc'];
    if (dayKey && BROWSER_APP_NAMES.some(b => (stat.app_name || '').toLowerCase().includes(b))) {
      browserDates.add(dayKey);
    }
  });

  // Per-day: total app time and "top app" vs "other apps" (meaningful split; no apps vs websites).
  dailyAppAggregates.forEach((appMap, date) => {
    const existing = dailyStats.get(date) || { apps: 0, websites: 0, total: 0, switches: 0, topApp: 0, otherApps: 0 };
    const appTotal = Array.from(appMap.values()).reduce((sum, val) => sum + val, 0);
    const topAppSeconds = appMap.size > 0 ? Math.max(...appMap.values()) : 0;
    const otherAppSeconds = appTotal - topAppSeconds;
    existing.apps += appTotal;
    existing.total += appTotal;
    existing.topApp = topAppSeconds;
    existing.otherApps = otherAppSeconds;
    dailyStats.set(date, existing);
  });

  dailyWebsiteAggregates.forEach((websiteMap, date) => {
    const existing = dailyStats.get(date) || { apps: 0, websites: 0, total: 0, switches: 0, topApp: 0, otherApps: 0 };
    const webSum = Array.from(websiteMap.values()).reduce((sum, val) => sum + val, 0);
    existing.websites += webSum;
    // Only add website sum to daily total if no browser app was active on that day
    if (!browserDates.has(date)) {
      existing.total += webSum;
    }
    dailyStats.set(date, existing);
  });

  // Add switches from summaries
  summaries.forEach(summary => {
    const dayKey = screentimeDateKey(summary.date);
    if (!dayKey) return;
    const existing = dailyStats.get(dayKey) || { apps: 0, websites: 0, total: 0, switches: 0, topApp: 0, otherApps: 0 };
    existing.switches += summary.total_switches || 0;
    dailyStats.set(dayKey, existing);
  });
  
  // Convert to array and sort by date (topApp/otherApps for "Top app vs Other" charts)
  const history = Array.from(dailyStats.entries())
    .map(([date, stats]) => ({
      date,
      minutes: Math.round(stats.total / 60),
      topAppMinutes: Math.round((stats.topApp ?? 0) / 60),
      otherMinutes: Math.round((stats.otherApps ?? 0) / 60),
      switches: stats.switches,
    }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  // Calculate averages
  const last7Days = history.slice(-7);
  const prev7Days = history.slice(-14, -7);
  
  const avg7Days = last7Days.length > 0
    ? Math.round(last7Days.reduce((sum, d) => sum + d.minutes, 0) / last7Days.length)
    : 0;
  
  const prevAvg7Days = prev7Days.length > 0
    ? Math.round(prev7Days.reduce((sum, d) => sum + d.minutes, 0) / prev7Days.length)
    : 0;
  
  const trend = prevAvg7Days > 0
    ? Math.round(((avg7Days - prevAvg7Days) / prevAvg7Days) * 100)
    : 0;
  
  // Calculate average switches for last 7 days
  const avgSwitches7Days = last7Days.length > 0
    ? Math.round(last7Days.reduce((sum, d) => sum + (d.switches || 0), 0) / last7Days.length)
    : 0;

  // Get today's switches
  const todaySwitches = history.length > 0 ? (history[history.length - 1]?.switches || 0) : 0;

  return {
    history: history.slice(-days), // return only the requested range of history to the UI
    avg7Days,
    trend,
    avgSwitches7Days,
    todaySwitches,
    isLoading: appsLoading || websitesLoading || summariesLoading,
  };
}
