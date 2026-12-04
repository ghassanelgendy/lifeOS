/// <reference path="../deno.d.ts" />

import { createClient } from 'npm:@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabase = createClient(supabaseUrl, serviceRoleKey);

interface AppData {
  AppName: string;
  Category: string;
  ProcessPath?: string;
  TotalTime: string;
  SessionCount: number;
  FirstSeen: string;
  LastSeen: string;
  LastActiveTime: string;
}

interface WebsiteData {
  Domain: string;
  TotalTime: string;
  SessionCount: number;
  FirstSeen: string;
  LastSeen: string;
  LastActiveTime: string;
  FaviconUrl?: string;
}

interface DayData {
  Date: string;
  Apps?: Record<string, AppData>;
  Websites?: Record<string, WebsiteData>;
  TotalSwitches?: number;
  TotalTime?: string;
  TotalApps?: number;
}

/** One entry per day for screentime_daily_summary (sent by tracker at root level). */
interface DailySummaryItem {
  date: string; // YYYY-MM-DD
  total_switches: number;
  total_apps: number;
}

interface FlatUsageItem {
  date?: string;
  name?: string;
  app_name?: string;
  app?: string;
  domain?: string;
  site?: string;
  url?: string;
  category?: string;
  process_path?: string;
  processPath?: string;
  favicon_url?: string;
  faviconUrl?: string;
  total_time_seconds?: number | string;
  duration_seconds?: number | string;
  seconds?: number | string;
  total_time?: number | string;
  totalTime?: number | string;
  duration?: number | string;
  time?: string;
  duration_minutes?: number | string;
  minutes?: number | string;
  total_minutes?: number | string;
  totalMinutes?: number | string;
  session_count?: number | string;
  sessions?: number | string;
  sessionCount?: number | string;
  first_seen_at?: string;
  firstSeenAt?: string;
  FirstSeen?: string;
  last_seen_at?: string;
  lastSeenAt?: string;
  LastSeen?: string;
  last_active_at?: string;
  lastActiveAt?: string;
  LastActiveTime?: string;
  kind?: string;
  type?: string;
}

interface FlatSnapshot {
  date?: string;
  apps?: FlatUsageItem[];
  websites?: FlatUsageItem[];
  items?: FlatUsageItem[];
  total_switches?: number | string;
  totalSwitches?: number | string;
  total_apps?: number | string;
  totalApps?: number | string;
}

interface ScreentimePayload {
  user_id: string;
  device_id?: string;
  platform: string;
  source: string;
  /**
   * iOS Shortcut: add upload timestamp fields at root level (NOT per app item).
   * - upload_date: YYYY-MM-DD (recommended)
   * - upload_time: STRONGLY recommended — current local HH, HH:mm, or HH:mm:ss.
   *
   * These do not change how usage totals are aggregated, but activity_summary uploads (the
   * iOS text-paste path) carry no per-app timestamps at all, so this becomes the
   * last_active_at/first_seen_at backfilled onto every app in the upload — which is what the
   * Dashboard's Day-progress timeline packs backward from. Omitting upload_time makes every
   * app in the upload collapse to the same instant (server receipt time, or midnight if only
   * upload_date is sent), bunching that day's usage into one block instead of spreading it
   * across the day.
   */
  upload_date?: string;
  upload_time?: string;
  uploadDate?: string;
  uploadTime?: string;
  /** If true, include extra debug info + read-back counts in response. */
  debug?: boolean;
  is_cumulative?: boolean;
  cumulative?: boolean;
  /** Per-day app/website usage (nested year -> month -> week -> day). */
  data?: {
    Years: Record<string, {
      Months: Record<string, {
        Weeks: Record<string, {
          Days: Record<string, DayData>;
        }>;
      }>;
    }>;
  };
  /** Per-day summary for screentime_daily_summary. */
  daily_summaries?: DailySummaryItem[];

  /** Flat snapshots, convenient for iOS Shortcut uploads/backfills. */
  snapshots?: FlatSnapshot[];

  /** Optional root-level single-date upload if snapshots is omitted. */
  date?: string;
  apps?: FlatUsageItem[];
  websites?: FlatUsageItem[];
  items?: FlatUsageItem[];
  total_switches?: number | string;
  totalSwitches?: number | string;
  total_apps?: number | string;
  totalApps?: number | string;
  /** Plain-text summary from iOS Activity block (name + duration per line). */
  activity_summary?: string;
  /** Explicit time added in the payload for phone */
  time?: string;
}

function parseTimeToSeconds(timeStr: string): number {
  const trimmed = String(timeStr || '').trim();
  if (!trimmed) return 0;

  const parts = trimmed.split(':');
  if (parts.length === 3) {
    const hours = parseInt(parts[0], 10) || 0;
    const minutes = parseInt(parts[1], 10) || 0;
    const secondsParts = parts[2].split('.');
    const seconds = parseInt(secondsParts[0], 10) || 0;
    return Math.max(0, hours * 3600 + minutes * 60 + seconds);
  }

  if (parts.length === 2) {
    const minutes = parseInt(parts[0], 10) || 0;
    const secondsParts = parts[1].split('.');
    const seconds = parseInt(secondsParts[0], 10) || 0;
    return Math.max(0, minutes * 60 + seconds);
  }

  return 0;
}

function parseDurationToSeconds(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value));
  }

  if (typeof value !== 'string') return 0;
  // Normalize whitespace (including non-breaking spaces \u00A0) and strip commas
  let trimmed = value.replace(/[\u00A0\u2000-\u200B\u202F\u205F]/g, ' ').replace(/,/g, '').trim();
  if (!trimmed) return 0;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Math.round(parseFloat(trimmed)));
  }

  if (trimmed.includes(':')) {
    return parseTimeToSeconds(trimmed);
  }

  // Support patterns like: 1h 20m, 1 hr 20 min, 45m, 45 mins, 30s, 30 secs
  const hoursMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i);
  const minutesMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/i);
  const secondsMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)\b/i);

  if (hoursMatch || minutesMatch || secondsMatch) {
    const hours = hoursMatch ? parseFloat(hoursMatch[1]) : 0;
    const minutes = minutesMatch ? parseFloat(minutesMatch[1]) : 0;
    const seconds = secondsMatch ? parseFloat(secondsMatch[1]) : 0;
    return Math.max(0, Math.round(hours * 3600 + minutes * 60 + seconds));
  }

  return 0;
}

function parseDateToDateString(dateStr: string): string {
  const raw = String(dateStr || '').trim();
  if (!raw) return raw;

  // Already standard YYYY-MM-DD
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // Handle slash or dash formatted dates like "02/09/2026", "2/9/26", "02/09/2026, 11:40 PM"
  const slashMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2}|\d{4})(?:[\s,]+.*)?$/);
  if (slashMatch) {
    const a = parseInt(slashMatch[1], 10);
    const b = parseInt(slashMatch[2], 10);
    const yRaw = slashMatch[3];
    let year = parseInt(yRaw, 10);
    if (yRaw.length === 2) year = 2000 + year;

    let month = a;
    let day = b;

    const now = new Date();
    const currentMonth = now.getUTCMonth() + 1; // 1-12
    const currentDay = now.getUTCDate();       // 1-31

    if (a > 12 && b <= 12) {
      // Must be D/M (e.g. 25/09/2026)
      day = a;
      month = b;
    } else if (b > 12 && a <= 12) {
      // Must be M/D (e.g. 09/25/2026)
      month = a;
      day = b;
    } else {
      // Both <= 12 (e.g. 02/09/2026): Check which matches current month / day
      if (b === currentMonth && a === currentDay) {
        // e.g. a=2, b=9 and today is September 2 -> Day=2, Month=9 (D/M format)
        day = a;
        month = b;
      } else if (a === currentMonth && b === currentDay) {
        // e.g. a=9, b=2 and today is September 2 -> Month=9, Day=2 (M/D format)
        month = a;
        day = b;
      } else {
        // Fallback default: assume D/M for device locales outside US, but if year matches current year
        // prioritize D/M
        day = a;
        month = b;
      }
    }

    if (
      Number.isFinite(year) &&
      Number.isFinite(month) &&
      Number.isFinite(day) &&
      year >= 2000 &&
      year <= 2100 &&
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= 31
    ) {
      const mm = String(month).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      return `${year}-${mm}-${dd}`;
    }
  }

  try {
    const date = new Date(raw);
    if (isNaN(date.getTime())) {
      return raw.split('T')[0].split(' ')[0];
    }
    return date.toISOString().split('T')[0];
  } catch {
    return raw.split('T')[0].split(' ')[0];
  }
}

function parseTimestamp(tsStr: string): string | null {
  try {
    const date = new Date(tsStr);
    if (isNaN(date.getTime())) return null;
    return date.toISOString();
  } catch {
    return null;
  }
}

function buildUploadedAt(uploadDateRaw: string, uploadTimeRaw?: string | null, fallbackNow?: string): string | null {
  const datePart = parseDateToDateString(uploadDateRaw);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return null;

  const timeTrimmed = (uploadTimeRaw || '').trim();
  if (!timeTrimmed) {
    // No time-of-day was sent (the iOS Shortcut only sends upload_date by default). Falling
    // back to midnight here used to collapse every app in the upload onto the same instant,
    // which then "packs" the whole day's usage into a single bunched block at the very start
    // of the Dashboard's Day-progress timeline instead of spreading it across the day. Use
    // the server's current time-of-day instead — it's a real timestamp (when the Shortcut
    // actually ran), so the pack-backward reconstruction lands somewhere sensible (typically
    // evening, when people tend to run the Shortcut) rather than always at 00:00.
    const now = fallbackNow ? new Date(fallbackNow) : new Date();
    if (isNaN(now.getTime())) return `${datePart}T00:00:00.000Z`;
    const hhStr = String(now.getUTCHours()).padStart(2, '0');
    const mmStr = String(now.getUTCMinutes()).padStart(2, '0');
    const ssStr = String(now.getUTCSeconds()).padStart(2, '0');
    return `${datePart}T${hhStr}:${mmStr}:${ssStr}.000Z`;
  }

  // Accept HH, HH:mm, or HH:mm:ss.
  const m = timeTrimmed.match(/^(\d{1,2})(?::(\d{1,2}))?(?::(\d{1,2}))?$/);
  if (!m) return null;
  const hh = Math.max(0, Math.min(23, parseInt(m[1], 10) || 0));
  const mm = Math.max(0, Math.min(59, parseInt(m[2] ?? '0', 10) || 0));
  const ss = Math.max(0, Math.min(59, parseInt(m[3] ?? '0', 10) || 0));
  const hhStr = String(hh).padStart(2, '0');
  const mmStr = String(mm).padStart(2, '0');
  const ssStr = String(ss).padStart(2, '0');
  
  // Try to use a timezone offset if provided in the future, otherwise default to local time string without Z
  return `${datePart}T${hhStr}:${mmStr}:${ssStr}`;
}

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function firstString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

function firstNumber(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      return Math.round(value);
    }
    if (typeof value === 'string' && value.trim() && !Number.isNaN(Number(value))) {
      return Math.round(Number(value));
    }
  }
  return null;
}

function getItemDurationSeconds(item: Record<string, unknown>): number {
  const secondsDirect = firstNumber(item, [
    'total_time_seconds',
    'duration_seconds',
    'seconds',
    'totalSeconds',
  ]);
  if (secondsDirect !== null) return Math.max(0, secondsDirect);

  const minutesDirect = firstNumber(item, [
    'duration_minutes',
    'minutes',
    'total_minutes',
    'totalMinutes',
  ]);
  if (minutesDirect !== null) return Math.max(0, minutesDirect * 60);

  const durationRaw = item.total_time ?? item.totalTime ?? item.duration ?? item.time;
  return parseDurationToSeconds(durationRaw);
}

function getItemSessionCount(item: Record<string, unknown>): number {
  const count = firstNumber(item, ['session_count', 'sessions', 'sessionCount', 'SessionCount']);
  return Math.max(0, count ?? 0);
}

function minIso(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a < b ? a : b;
}

function maxIso(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
}

function extractDomain(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const normalizeHost = (host: string) => host.replace(/^www\./i, '').toLowerCase();

  try {
    const asUrl = new URL(trimmed);
    return normalizeHost(asUrl.hostname);
  } catch {
    // Not a full URL. Try adding protocol.
  }

  try {
    const asUrl = new URL(`https://${trimmed}`);
    return normalizeHost(asUrl.hostname);
  } catch {
    return normalizeHost(trimmed.split('/')[0]);
  }
}

function isWebsiteItem(item: Record<string, unknown>): boolean {
  const explicitKind = firstString(item, ['kind', 'type'])?.toLowerCase();
  if (explicitKind) {
    if (['website', 'web', 'site', 'domain', 'url'].includes(explicitKind)) return true;
    if (['app', 'application'].includes(explicitKind)) return false;
  }

  return firstString(item, ['domain', 'site', 'url']) !== null;
}

const TIKTOK_IDS = ['tiktok', 'tiktok lite', 'com.zhiliaoapp.musically', 'com.ss.android.ugc.trill', 'com.zhiliaoapp.musically.go'];

function isTikTokApp(appName?: string | null, processPath?: string | null): boolean {
  return [appName, processPath].some((v) => !!v && TIKTOK_IDS.includes(v.trim().toLowerCase()));
}

/**
 * Categorize app by name. Returns category string or 'Uncategorized' if no match.
 */
function categorizeApp(appName: string): string {
  if (!appName) return 'Uncategorized';
  const normalized = appName.toLowerCase().trim();
  
  // App name to category mapping (case-insensitive, normalized)
  const appCategoryMap: Record<string, string> = {
    // Development Tools
    'code': 'Development',
    'cursor': 'Development',
    'windowsterminal': 'Development',
    'notepad': 'Development',
    'jetbrains-toolbox': 'Development',
    'githubdesktop': 'Development',
    'powershell': 'Development',
    'visual studio code': 'Development',
    'vscode': 'Development',
    
    // Productivity
    'icloudpasswords': 'Productivity',
    'icloudpasswordsextensionhelper': 'Productivity',
    'excel': 'Productivity',
    'powerpnt': 'Productivity',
    'powerpoint': 'Productivity',
    'word': 'Productivity',
    'onenote': 'Productivity',
    'outlook': 'Productivity',
    'notes': 'Productivity',
    'reminders': 'Productivity',
    'calendar': 'Productivity',
    'google calendar': 'Productivity',
    'shortcuts': 'Productivity',
    'zoho desk': 'Productivity',
    'gemini': 'Productivity',
    'chatgpt': 'Productivity',
    
    // Utilities
    'snippingtool': 'Utilities',
    'winrar': 'Utilities',
    'calculator': 'Utilities',
    'cleanmgr': 'Utilities',
    'disk cleanup': 'Utilities',
    
    // Entertainment
    'vlc': 'Entertainment',
    'applemusic': 'Entertainment',
    'itunes': 'Entertainment',
    'music': 'Entertainment',
    'youtube': 'Entertainment',
    'instagram': 'Entertainment',
    'netflix': 'Entertainment',
    'spotify': 'Entertainment',
    
    // Communication
    'whatsapp.root': 'Communication',
    'whatsapp': 'Communication',
    'wa business': 'Communication',
    'messages': 'Communication',
    'mail': 'Communication',
    'facetime': 'Communication',
    'telegram': 'Communication',
    'signal': 'Communication',
    'discord': 'Communication',
    'slack': 'Communication',
    'phone': 'Communication',
    'incallservice': 'Communication',
    
    // Web Browsing
    'safari': 'Web Browsing',
    'msedge': 'Web Browsing',
    'chrome': 'Web Browsing',
    'firefox': 'Web Browsing',
    'explorer': 'Web Browsing',
    'shellexperiencehost': 'Web Browsing',
    'msiexec': 'Web Browsing',
    'startmenuexperiencehost': 'Web Browsing',
    'web': 'Web Browsing',
    
    // Social Media
    'tiktok': 'Social',
    'facebook': 'Social',
    'twitter': 'Social',
    'x': 'Social',
    'linkedin': 'Social',
    'reddit': 'Social',
    'snapchat': 'Social',
    
    // Photo & Video Editing
    'photoshop': 'Media',
    'capcut': 'Media',
    'snapseed': 'Media',
    'picsart': 'Media',
    'photos': 'Media',
    'vn': 'Media',
    'edits': 'Media',
    'premiere': 'Media',
    'after effects': 'Media',
    'lightroom': 'Media',
    
    // Finance & Banking
    'qnb bebasata': 'Finance',
    'myfawry': 'Finance',
    'thndr': 'Finance',
    'instapay': 'Finance',
    'noon': 'Finance',
    
    // Health & Fitness
    'health': 'Health',
    'huawei health': 'Health',
    'apple health': 'Health',
    'fitness': 'Health',
    'strava': 'Health',
    
    // System & Settings (Windows/iOS system components)
    'settings': 'System',
    'clock': 'System',
    'app store': 'System',
    'softwareupdate': 'System',
    'applicationframehost': 'System',
    'shellhost': 'System',
    'searchhost': 'System',
    'pickerhost': 'System',
    'credentialuibroker': 'System',
    'lockapp': 'System',
    'user authentication': 'System',
    'authkituiservice': 'System',
    'ctnotifyuiservice': 'System',
    'synetpenh': 'System',
    'keyboarddrv': 'System',
    'vedetector': 'System',
    'rdcfg': 'System',
    'mmc': 'System',
    'compil32': 'System',
    'mspcmanager': 'System',
    'screentimeunlock': 'System',
    'chronos-screentime': 'System',
    'lifeos': 'System',
    'appledevices': 'System',
    'olk': 'System',
    'openwith': 'System',
    
    // Cloud & Storage
    'icloudhome': 'Cloud',
    'drive': 'Cloud',
    'dropbox': 'Cloud',
    'onedrive': 'Cloud',
    'google drive': 'Cloud',
    
    // Maps & Navigation
    'google maps': 'Navigation',
    'maps': 'Navigation',
    'waze': 'Navigation',
    'apple maps': 'Navigation',
    
    // Gaming
    'ld': 'Gaming',
    'steam': 'Gaming',
    'epic games': 'Gaming',
  };
  
  // Direct match
  if (appCategoryMap[normalized]) {
    return appCategoryMap[normalized];
  }
  
  // Pattern matching for variations (fallback when exact match not found)
  if (/code|editor|ide|studio|dev/i.test(normalized)) return 'Development'
  ;
  if (/terminal|cmd|powershell|bash|shell|console/i.test(normalized)) return 'Development';
  if (/git|github|gitlab|bitbucket|version control/i.test(normalized)) return 'Development';
  if (/browser|chrome|edge|firefox|safari|web|explorer/i.test(normalized)) return 'Browsing';
  if (/photo|image|picture|gallery|camera|snap/i.test(normalized)) return 'Media';
  if (/video|movie|film|player|vlc|media player/i.test(normalized)) return 'Media';
  if (/music|audio|sound|spotify|apple music|itunes|streaming/i.test(normalized)) return 'Entertainment';
  if (/message|chat|whatsapp|telegram|signal|messenger|sms/i.test(normalized)) return 'Communication';
  if (/mail|email|outlook|gmail|post/i.test(normalized)) return 'Communication';
  if (/social|facebook|twitter|instagram|linkedin|snapchat|tiktok/i.test(normalized)) return 'Social';
  if (/note|memo|notepad|text|document|write/i.test(normalized)) return 'Productivity';
  if (/calendar|schedule|reminder|todo|task/i.test(normalized)) return 'Productivity';
  if (/bank|finance|payment|wallet|money|fawry|thndr|instapay/i.test(normalized)) return 'Finance';
  if (/health|fitness|workout|exercise|wellness/i.test(normalized)) return 'Health';
  if (/map|navigation|gps|location|directions/i.test(normalized)) return 'Navigation';
  if (/game|gaming|play|steam|epic/i.test(normalized)) return 'Gaming';
  if (/setting|config|preference|control panel|options/i.test(normalized)) return 'System';
  if (/system|windows|host|service|driver|process|exec|manager/i.test(normalized)) return 'System';
  if (/cloud|sync|backup|storage|icloud|drive|dropbox/i.test(normalized)) return 'Cloud';
  if (/utility|tool|helper|manager|clean|snipping|calculator/i.test(normalized)) return 'Utilities';
  if (/ai|assistant|chatgpt|gemini|claude/i.test(normalized)) return 'Productivity';
  
  return 'Uncategorized';
}

function parseActivitySummary(text: string): FlatUsageItem[] {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .map((line) => {
      // Clean non-breaking spaces
      const cleanLine = line.replace(/[\u00A0\u2000-\u200B\u202F\u205F]/g, ' ').trim();
      let name = '';
      let durationLabel = '';

      // Pattern 1: AppName (1h 20m) or AppName [1h 20m]
      const parenMatch = cleanLine.match(/^(.+?)\s*[\(\[]([^\)\]]+)[\)\]]$/);
      if (parenMatch) {
        name = parenMatch[1].trim();
        durationLabel = parenMatch[2].trim();
      } else {
        // Pattern 2: AppName: 1h 20m, AppName - 1h 20m, AppName -> 1h 20m, AppName | 1h 20m, AppName \t 1h 20m, AppName, 1h 20m
        const sepMatch = cleanLine.match(/^(.+?)\s*(?::|->|-|—|–|\||\t|,)\s*(\d+.*)$/);
        if (sepMatch) {
          name = sepMatch[1].trim();
          durationLabel = sepMatch[2].trim();
        } else {
          // Pattern 3: AppName 1h 20m (space before duration pattern)
          const spaceMatch = cleanLine.match(/^(.+?)\s+(\d+\s*(?:h|hr|hours?|m|min|minutes?|s|sec|seconds?|:).*)$/i);
          if (spaceMatch) {
            name = spaceMatch[1].trim();
            durationLabel = spaceMatch[2].trim();
          }
        }
      }

      if (!name || !durationLabel) return null;

      // Strip leading bullet markers or numbers if present (e.g. "1. Safari" or "- Chrome")
      name = name.replace(/^[-*•\d.]+\s*/, '').trim();
      if (!name) return null;

      const durationSeconds = parseDurationToSeconds(durationLabel);
      if (durationSeconds <= 0) return null;
      const isWebsite = /\./.test(name) && !name.endsWith('.app') && !name.endsWith('.exe');
      const entry: FlatUsageItem = {
        total_time_seconds: durationSeconds,
        duration: durationLabel,
        duration_minutes: Math.round(durationSeconds / 60),
      };
      if (isWebsite) {
        entry.domain = name;
      } else {
        entry.app_name = name;
      }
      return entry;
    })
    .filter((item): item is FlatUsageItem => item !== null);
}

function isPcLockApp(appName: string, source: string, platform: string): boolean {
  const normalizedApp = String(appName || '').trim().toLowerCase();
  const normalizedSource = String(source || '').trim().toLowerCase();
  const normalizedPlatform = String(platform || '').trim().toLowerCase();
  const isPc =
    normalizedSource === 'pc' ||
    normalizedPlatform === 'windows' ||
    normalizedPlatform === 'macos' ||
    normalizedPlatform === 'linux';
  return isPc && normalizedApp === 'lockapp';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const FUNCTION_VERSION = 'upload-screentime@2026-02-17';
    const received_at = new Date().toISOString();
    const payload = (await req.json()) as ScreentimePayload;

    if (!payload.user_id) {
      return new Response(
        JSON.stringify({ error: 'user_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Root-level upload timestamp for iOS Shortcut. This does NOT affect how usage totals
    // are aggregated (total_time_seconds per app is unaffected either way), but it DOES
    // become the backfilled last_active_at/first_seen_at for every app in this upload when
    // per-item timestamps aren't provided (always true for activity_summary uploads) — see
    // pushAppRow below. That backfilled value is what the Dashboard's Day-progress timeline
    // packs backward from, so sending an accurate upload_time (current local HH:mm) alongside
    // upload_date meaningfully improves how well that timeline reflects real usage.
    const payloadRecord = toRecord(payload);
    const uploadDateRaw = firstString(payloadRecord, ['uploaded_date', 'upload_date', 'uploadDate', 'date']);
    const uploadTimeRaw = firstString(payloadRecord, ['upload_time', 'uploadTime', 'time']);
    const upload_date = uploadDateRaw ? parseDateToDateString(uploadDateRaw) : null;
    const upload_time = uploadTimeRaw ? uploadTimeRaw.trim() : null;
    // Fall back to server received_at when the shortcut doesn't send an upload date,
    // or when the buildUploadedAt format returns null (e.g. 12-hour format "4:30 PM").
    let uploaded_at = received_at;
    if (uploadDateRaw) {
      const parsed = buildUploadedAt(uploadDateRaw, uploadTimeRaw, received_at);
      if (parsed) {
        uploaded_at = parsed;
      }
    }
    const debugEnabled = payload.debug === true;

    const normalizedSnapshots = Array.isArray(payload.snapshots) ? [...payload.snapshots] : [];
    let activitySummaryDateUsed: string | null = null;
    let parsedActivityItemsCount = 0;
    if (payload.activity_summary) {
      const activityItems = parseActivitySummary(payload.activity_summary);
      parsedActivityItemsCount = activityItems.length;
      if (activityItems.length > 0) {
        const activityDate = upload_date || parseDateToDateString(payload.date || new Date().toISOString());
        activitySummaryDateUsed = activityDate;
        normalizedSnapshots.push({
          date: activityDate,
          items: activityItems,
        });
      } else {
        const hasOtherPayload =
          (payload.data && typeof payload.data.Years === 'object' && Object.keys(payload.data.Years).length > 0) ||
          (Array.isArray(payload.daily_summaries) && payload.daily_summaries.length > 0) ||
          (Array.isArray(payload.snapshots) && payload.snapshots.length > 0) ||
          (Array.isArray(payload.apps) && payload.apps.length > 0) ||
          (Array.isArray(payload.websites) && payload.websites.length > 0) ||
          (Array.isArray(payload.items) && payload.items.length > 0);

        if (!hasOtherPayload) {
          return new Response(
            JSON.stringify({
              error: 'activity_summary was provided but no valid rows could be parsed.',
              hint:
                'Each line must look like: "Instagram (42m)" or "YouTube (1h 12m)" or "x.com (11m)". ' +
                'Also send root-level "date" (YYYY-MM-DD) for the screentime day you are uploading.',
            }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }
    }

    const hasYears = payload.data && typeof payload.data.Years === 'object' && Object.keys(payload.data.Years).length > 0;
    const hasDailySummaries = Array.isArray(payload.daily_summaries) && payload.daily_summaries.length > 0;
    const hasSnapshots = normalizedSnapshots.length > 0;
    const hasRootItems =
      (Array.isArray(payload.apps) && payload.apps.length > 0) ||
      (Array.isArray(payload.websites) && payload.websites.length > 0) ||
      (Array.isArray(payload.items) && payload.items.length > 0);
    const hasRootSummary =
      firstNumber(payloadRecord, ['total_switches', 'totalSwitches']) !== null ||
      firstNumber(payloadRecord, ['total_apps', 'totalApps']) !== null;

    if (!hasYears && !hasDailySummaries && !hasSnapshots && !hasRootItems && !hasRootSummary) {
      return new Response(
        JSON.stringify({
          error: 'Provide one of: data.Years, daily_summaries, snapshots, or root-level apps/websites/items',
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(payload.user_id)) {
      return new Response(
        JSON.stringify({ error: 'Invalid user_id format. Must be a valid UUID.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const source = payload.source || 'pc';
    const rawPlatform = (payload.platform || 'windows') as string;
    const platformLower = rawPlatform.toLowerCase();
    const platform = platformLower || 'windows';
    const deviceId = payload.device_id || '';
    const isCumulative = payload.is_cumulative === true || payload.cumulative === true || !!payload.activity_summary || source === 'phone' || source === 'mobile';
    const todayDate = new Date().toISOString().split('T')[0];

    const appRows: any[] = [];
    const websiteRows: any[] = [];
    const summaryRows: any[] = [];

    const pushAppRow = (dateStr: string, raw: unknown) => {
      const item = toRecord(raw);
      const appName = firstString(item, ['app_name', 'app', 'name', 'AppName']);
      if (!appName) return;
      if (isPcLockApp(appName, source, platform)) return;

      let firstSeen = firstString(item, ['first_seen_at', 'firstSeenAt', 'FirstSeen']);
      let lastSeen = firstString(item, ['last_seen_at', 'lastSeenAt', 'LastSeen']);
      let lastActive = firstString(item, ['last_active_at', 'lastActiveAt', 'LastActiveTime']);
      
      const durationSeconds = getItemDurationSeconds(item);

      // Backfill missing timestamps using the root upload time if available
      if (!lastActive && uploaded_at) lastActive = uploaded_at;
      if (!lastSeen && uploaded_at) lastSeen = uploaded_at;
      if (!firstSeen && uploaded_at) {
        const d = new Date(uploaded_at);
        if (!isNaN(d.getTime())) {
          d.setSeconds(d.getSeconds() - durationSeconds);
          firstSeen = d.toISOString();
        }
      }

      const processPath = firstString(item, ['process_path', 'processPath', 'ProcessPath']);
      // Use provided category if available, otherwise categorize by app name
      const providedCategory = firstString(item, ['category', 'Category']);
      const category = isTikTokApp(appName, processPath)
        ? 'Social'
        : providedCategory && providedCategory !== 'Uncategorized'
          ? providedCategory
          : categorizeApp(appName);

      appRows.push({
        user_id: payload.user_id,
        date: dateStr,
        source,
        device_id: deviceId,
        platform,
        app_name: appName,
        category,
        process_path: processPath,
        total_time_seconds: durationSeconds,
        session_count: getItemSessionCount(item),
        first_seen_at: firstSeen ? parseTimestamp(firstSeen) : null,
        last_seen_at: lastSeen ? parseTimestamp(lastSeen) : null,
        last_active_at: lastActive ? parseTimestamp(lastActive) : null,
      });
    };

    const pushWebsiteRow = (dateStr: string, raw: unknown) => {
      const item = toRecord(raw);
      const rawDomain = firstString(item, ['domain', 'site', 'url', 'name', 'Domain']);
      if (!rawDomain) return;
      const domain = extractDomain(rawDomain);
      if (!domain) return;

      let firstSeen = firstString(item, ['first_seen_at', 'firstSeenAt', 'FirstSeen']);
      let lastSeen = firstString(item, ['last_seen_at', 'lastSeenAt', 'LastSeen']);
      let lastActive = firstString(item, ['last_active_at', 'lastActiveAt', 'LastActiveTime']);

      const durationSeconds = getItemDurationSeconds(item);

      // Backfill missing timestamps using the root upload time if available
      if (!lastActive && uploaded_at) lastActive = uploaded_at;
      if (!lastSeen && uploaded_at) lastSeen = uploaded_at;
      if (!firstSeen && uploaded_at) {
        const d = new Date(uploaded_at);
        if (!isNaN(d.getTime())) {
          d.setSeconds(d.getSeconds() - durationSeconds);
          firstSeen = d.toISOString();
        }
      }

      websiteRows.push({
        user_id: payload.user_id,
        date: dateStr,
        source,
        device_id: deviceId,
        platform,
        domain,
        favicon_url: firstString(item, ['favicon_url', 'faviconUrl', 'FaviconUrl']),
        total_time_seconds: durationSeconds,
        session_count: getItemSessionCount(item),
        first_seen_at: firstSeen ? parseTimestamp(firstSeen) : null,
        last_seen_at: lastSeen ? parseTimestamp(lastSeen) : null,
        last_active_at: lastActive ? parseTimestamp(lastActive) : null,
      });
    };

    // Build daily summary rows from root-level daily_summaries.
    if (hasDailySummaries && payload.daily_summaries) {
      const byKey = new Map<string, {
        user_id: string;
        date: string;
        source: string;
        device_id: string;
        platform: string;
        total_switches: number;
        total_apps: number;
      }>();

      for (const item of payload.daily_summaries) {
        const dateStr = parseDateToDateString(item.date);
        const key = `${dateStr}|${source}|${deviceId}|${platform}`;
        const nextSwitches = typeof item.total_switches === 'number' ? Math.max(0, Math.round(item.total_switches)) : 0;
        const nextApps = typeof item.total_apps === 'number' ? Math.max(0, Math.round(item.total_apps)) : 0;
        const existing = byKey.get(key);

        if (existing) {
          existing.total_switches = isCumulative ? Math.max(existing.total_switches, nextSwitches) : nextSwitches;
          existing.total_apps = isCumulative ? Math.max(existing.total_apps, nextApps) : nextApps;
        } else {
          byKey.set(key, {
            user_id: payload.user_id,
            date: dateStr,
            source,
            device_id: deviceId,
            platform,
            total_switches: nextSwitches,
            total_apps: nextApps,
          });
        }
      }

      summaryRows.push(...byKey.values());
    }

    // Build app/website rows and optionally summary from data.Years
    if (hasYears && payload.data) {
      for (const yearKey in payload.data.Years) {
        const year = payload.data.Years[yearKey];
        if (!year.Months) continue;

        for (const monthKey in year.Months) {
          const month = year.Months[monthKey];
          if (!month.Weeks) continue;

          for (const weekKey in month.Weeks) {
            const week = month.Weeks[weekKey];
            if (!week.Days) continue;

            for (const dayKey in week.Days) {
              const day = week.Days[dayKey];
              const dateStr = day.Date ? parseDateToDateString(day.Date) : parseDateToDateString(dayKey);

              if (day.Apps) {
                for (const appKey in day.Apps) {
                  const app = day.Apps[appKey];
                  const appName = app.AppName || appKey;
                  if (isPcLockApp(appName, source, platform)) continue;
                  const processPath = app.ProcessPath || null;
                  const providedCategory = app.Category;
                  const category = isTikTokApp(appName, processPath)
                    ? 'Social'
                    : providedCategory && providedCategory !== 'Uncategorized'
                      ? providedCategory
                      : categorizeApp(appName);
                  appRows.push({
                    user_id: payload.user_id,
                    date: dateStr,
                    source,
                    device_id: deviceId,
                    platform,
                    app_name: appName,
                    category,
                    process_path: processPath,
                    total_time_seconds: parseTimeToSeconds(app.TotalTime),
                    session_count: app.SessionCount || 0,
                    first_seen_at: app.FirstSeen ? parseTimestamp(app.FirstSeen) : null,
                    last_seen_at: app.LastSeen ? parseTimestamp(app.LastSeen) : null,
                    last_active_at: app.LastActiveTime ? parseTimestamp(app.LastActiveTime) : null,
                  });
                }
              }

              if (day.Websites) {
                for (const domainKey in day.Websites) {
                  const website = day.Websites[domainKey];
                  websiteRows.push({
                    user_id: payload.user_id,
                    date: dateStr,
                    source,
                    device_id: deviceId,
                    platform,
                    domain: website.Domain || domainKey,
                    favicon_url: website.FaviconUrl || null,
                    total_time_seconds: parseTimeToSeconds(website.TotalTime),
                    session_count: website.SessionCount || 0,
                    first_seen_at: website.FirstSeen ? parseTimestamp(website.FirstSeen) : null,
                    last_seen_at: website.LastSeen ? parseTimestamp(website.LastSeen) : null,
                    last_active_at: website.LastActiveTime ? parseTimestamp(website.LastActiveTime) : null,
                  });
                }
              }

              // Fallback for legacy payloads without daily_summaries.
              if (!hasDailySummaries) {
                summaryRows.push({
                  user_id: payload.user_id,
                  date: dateStr,
                  source,
                  device_id: deviceId,
                  platform,
                  total_switches: day.TotalSwitches ?? 0,
                  total_apps: day.TotalApps ?? 0,
                });
              }
            }
          }
        }
      }
    }

    // Build rows from iOS-friendly snapshots.
    if (hasSnapshots) {
      for (const snapshotRaw of normalizedSnapshots) {
        const snapshot = toRecord(snapshotRaw);
        const snapshotDateInput = firstString(snapshot, ['date']) || payload.date || todayDate;
        const dateStr = parseDateToDateString(snapshotDateInput);

        const snapshotApps = Array.isArray(snapshot.apps) ? snapshot.apps : [];
        const snapshotWebsites = Array.isArray(snapshot.websites) ? snapshot.websites : [];
        const snapshotItems = Array.isArray(snapshot.items) ? snapshot.items : [];

        for (const appItem of snapshotApps) {
          const itemDate = firstString(toRecord(appItem), ['date']) || dateStr;
          pushAppRow(parseDateToDateString(itemDate), appItem);
        }

        for (const websiteItem of snapshotWebsites) {
          const itemDate = firstString(toRecord(websiteItem), ['date']) || dateStr;
          pushWebsiteRow(parseDateToDateString(itemDate), websiteItem);
        }

        for (const genericItem of snapshotItems) {
          const itemRecord = toRecord(genericItem);
          const itemDate = parseDateToDateString(firstString(itemRecord, ['date']) || dateStr);
          if (isWebsiteItem(itemRecord)) {
            pushWebsiteRow(itemDate, itemRecord);
          } else {
            pushAppRow(itemDate, itemRecord);
          }
        }

        const summarySwitches = firstNumber(snapshot, ['total_switches', 'totalSwitches']);
        const summaryApps = firstNumber(snapshot, ['total_apps', 'totalApps']);
        if (summarySwitches !== null || summaryApps !== null) {
          summaryRows.push({
            user_id: payload.user_id,
            date: dateStr,
            source,
            device_id: deviceId,
            platform,
            total_switches: Math.max(0, summarySwitches ?? 0),
            total_apps: Math.max(0, summaryApps ?? 0),
          });
        }
      }
    }

    // Build rows from root-level apps/websites/items.
    if (hasRootItems || hasRootSummary) {
      const baseDate = parseDateToDateString(payload.date || todayDate);
      const rootApps = Array.isArray(payload.apps) ? payload.apps : [];
      const rootWebsites = Array.isArray(payload.websites) ? payload.websites : [];
      const rootItems = Array.isArray(payload.items) ? payload.items : [];

      for (const appItem of rootApps) {
        const itemDate = firstString(toRecord(appItem), ['date']) || baseDate;
        pushAppRow(parseDateToDateString(itemDate), appItem);
      }

      for (const websiteItem of rootWebsites) {
        const itemDate = firstString(toRecord(websiteItem), ['date']) || baseDate;
        pushWebsiteRow(parseDateToDateString(itemDate), websiteItem);
      }

      for (const genericItem of rootItems) {
        const itemRecord = toRecord(genericItem);
        const itemDate = parseDateToDateString(firstString(itemRecord, ['date']) || baseDate);
        if (isWebsiteItem(itemRecord)) {
          pushWebsiteRow(itemDate, itemRecord);
        } else {
          pushAppRow(itemDate, itemRecord);
        }
      }

      const summarySwitches = firstNumber(payloadRecord, ['total_switches', 'totalSwitches']);
      const summaryApps = firstNumber(payloadRecord, ['total_apps', 'totalApps']);
      if (summarySwitches !== null || summaryApps !== null) {
        summaryRows.push({
          user_id: payload.user_id,
          date: baseDate,
          source,
          device_id: deviceId,
          platform,
          total_switches: Math.max(0, summarySwitches ?? 0),
          total_apps: Math.max(0, summaryApps ?? 0),
        });
      }
    }

    // Merge duplicate app rows (same user/date/source/device/platform/app_name).
    const appRowsByKey = new Map<string, typeof appRows[0]>();
    for (const row of appRows) {
      const key = `${row.date}|${row.source}|${row.device_id}|${row.platform}|${row.app_name}`;
      const existing = appRowsByKey.get(key);
      if (existing) {
        if (isCumulative) {
          existing.total_time_seconds = Math.max(existing.total_time_seconds, row.total_time_seconds);
          existing.session_count = Math.max(existing.session_count, row.session_count);
        } else {
          existing.total_time_seconds += row.total_time_seconds;
          existing.session_count += row.session_count;
        }
        existing.last_active_at = maxIso(existing.last_active_at, row.last_active_at);
        existing.first_seen_at = minIso(existing.first_seen_at, row.first_seen_at);
        existing.last_seen_at = maxIso(existing.last_seen_at, row.last_seen_at);
        if ((!existing.category || existing.category === 'Uncategorized') && row.category) existing.category = row.category;
        if (!existing.process_path && row.process_path) existing.process_path = row.process_path;
      } else {
        appRowsByKey.set(key, { ...row });
      }
    }
    const mergedAppRows = Array.from(appRowsByKey.values());

    // Merge duplicate website rows (same user/date/source/device/platform/domain).
    const websiteRowsByKey = new Map<string, typeof websiteRows[0]>();
    for (const row of websiteRows) {
      const key = `${row.date}|${row.source}|${row.device_id}|${row.platform}|${row.domain}`;
      const existing = websiteRowsByKey.get(key);
      if (existing) {
        if (isCumulative) {
          existing.total_time_seconds = Math.max(existing.total_time_seconds, row.total_time_seconds);
          existing.session_count = Math.max(existing.session_count, row.session_count);
        } else {
          existing.total_time_seconds += row.total_time_seconds;
          existing.session_count += row.session_count;
        }
        existing.last_active_at = maxIso(existing.last_active_at, row.last_active_at);
        existing.first_seen_at = minIso(existing.first_seen_at, row.first_seen_at);
        existing.last_seen_at = maxIso(existing.last_seen_at, row.last_seen_at);
        if (!existing.favicon_url && row.favicon_url) existing.favicon_url = row.favicon_url;
      } else {
        websiteRowsByKey.set(key, { ...row });
      }
    }
    const mergedWebsiteRows = Array.from(websiteRowsByKey.values());

    // Merge duplicate summary rows (same user/date/source/device/platform).
    const summaryRowsByKey = new Map<string, typeof summaryRows[0]>();
    for (const row of summaryRows) {
      const key = `${row.date}|${row.source}|${row.device_id}|${row.platform}`;
      const existing = summaryRowsByKey.get(key);
      if (existing) {
        existing.total_switches = isCumulative
          ? Math.max(existing.total_switches, row.total_switches)
          : row.total_switches;
        existing.total_apps = isCumulative
          ? Math.max(existing.total_apps, row.total_apps)
          : row.total_apps;
      } else {
        summaryRowsByKey.set(key, { ...row });
      }
    }
    const mergedSummaryRows = Array.from(summaryRowsByKey.values());

    // For cumulative uploads, keep monotonic max against existing rows to survive out-of-order uploads.
    if (isCumulative && mergedAppRows.length > 0) {
      const appDates = mergedAppRows.map((r) => r.date).sort();
      const minDate = appDates[0];
      const maxDate = appDates[appDates.length - 1];
      const appQuery = supabase
        .from('screentime_daily_app_stats')
        .select('date, app_name, total_time_seconds, session_count, first_seen_at, last_seen_at, last_active_at')
        .eq('user_id', payload.user_id)
        .eq('source', source)
        .eq('device_id', deviceId)
        .eq('platform', platform)
        .gte('date', minDate);
      const { data: existingApps, error: existingAppsError } = await (appQuery as any).lte('date', maxDate);

      if (existingAppsError) {
        return new Response(
          JSON.stringify({ error: `Failed reading existing app rows for cumulative merge: ${existingAppsError.message}` }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const existingAppsByKey = new Map<string, any>();
      for (const existing of existingApps || []) {
        existingAppsByKey.set(`${existing.date}|${existing.app_name}`, existing);
      }

      for (const row of mergedAppRows) {
        const existing = existingAppsByKey.get(`${row.date}|${row.app_name}`);
        if (!existing) continue;
        
        const existingTime = existing.total_time_seconds || 0;
        const existingSessions = existing.session_count || 0;
        
        // If duration hasn't grown since the last upload, the app hasn't been used.
        // We MUST preserve the existing last_active_at so it doesn't artificially jump forward.
        if (row.total_time_seconds <= existingTime) {
          row.last_active_at = existing.last_active_at;
          row.last_seen_at = existing.last_seen_at;
        } else {
          row.last_active_at = maxIso(row.last_active_at, existing.last_active_at || null);
          row.last_seen_at = maxIso(row.last_seen_at, existing.last_seen_at || null);
        }
        
        row.total_time_seconds = Math.max(row.total_time_seconds, existingTime);
        row.session_count = Math.max(row.session_count, existingSessions);
        row.first_seen_at = minIso(row.first_seen_at, existing.first_seen_at || null);

        // Optimization: Skip upserting if data hasn't changed to save DB write usage
        if (row.total_time_seconds === existingTime && row.session_count === existingSessions) {
          row._unchanged = true;
        }
      }
    }

    if (isCumulative && mergedWebsiteRows.length > 0) {
      const websiteDates = mergedWebsiteRows.map((r) => r.date).sort();
      const minDate = websiteDates[0];
      const maxDate = websiteDates[websiteDates.length - 1];
      const websiteQuery = supabase
        .from('screentime_daily_website_stats')
        .select('date, domain, total_time_seconds, session_count, first_seen_at, last_seen_at, last_active_at')
        .eq('user_id', payload.user_id)
        .eq('source', source)
        .eq('device_id', deviceId)
        .eq('platform', platform)
        .gte('date', minDate);
      const { data: existingWebsites, error: existingWebsitesError } = await (websiteQuery as any).lte('date', maxDate);

      if (existingWebsitesError) {
        return new Response(
          JSON.stringify({ error: `Failed reading existing website rows for cumulative merge: ${existingWebsitesError.message}` }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const existingWebsitesByKey = new Map<string, any>();
      for (const existing of existingWebsites || []) {
        existingWebsitesByKey.set(`${existing.date}|${existing.domain}`, existing);
      }

      for (const row of mergedWebsiteRows) {
        const existing = existingWebsitesByKey.get(`${row.date}|${row.domain}`);
        if (!existing) continue;
        
        const existingTime = existing.total_time_seconds || 0;
        const existingSessions = existing.session_count || 0;
        
        // If duration hasn't grown since the last upload, the website hasn't been used.
        // We MUST preserve the existing last_active_at so it doesn't artificially jump forward.
        if (row.total_time_seconds <= existingTime) {
          row.last_active_at = existing.last_active_at;
          row.last_seen_at = existing.last_seen_at;
        } else {
          row.last_active_at = maxIso(row.last_active_at, existing.last_active_at || null);
          row.last_seen_at = maxIso(row.last_seen_at, existing.last_seen_at || null);
        }
        
        row.total_time_seconds = Math.max(row.total_time_seconds, existingTime);
        row.session_count = Math.max(row.session_count, existingSessions);
        row.first_seen_at = minIso(row.first_seen_at, existing.first_seen_at || null);

        // Optimization: Skip upserting if data hasn't changed to save DB write usage
        if (row.total_time_seconds === existingTime && row.session_count === existingSessions) {
          row._unchanged = true;
        }
      }
    }

    if (isCumulative && mergedSummaryRows.length > 0) {
      const summaryDates = mergedSummaryRows.map((r) => r.date).sort();
      const minDate = summaryDates[0];
      const maxDate = summaryDates[summaryDates.length - 1];
      const summaryQuery = supabase
        .from('screentime_daily_summary')
        .select('date, total_switches, total_apps')
        .eq('user_id', payload.user_id)
        .eq('source', source)
        .eq('device_id', deviceId)
        .eq('platform', platform)
        .gte('date', minDate);
      const { data: existingSummaries, error: existingSummariesError } = await (summaryQuery as any).lte('date', maxDate);

      if (existingSummariesError) {
        return new Response(
          JSON.stringify({ error: `Failed reading existing summary rows for cumulative merge: ${existingSummariesError.message}` }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const existingSummaryByDate = new Map<string, any>();
      for (const existing of existingSummaries || []) {
        existingSummaryByDate.set(existing.date, existing);
      }

      for (const row of mergedSummaryRows) {
        const existing = existingSummaryByDate.get(row.date);
        if (!existing) continue;
        const existingSwitches = existing.total_switches || 0;
        const existingApps = existing.total_apps || 0;

        row.total_switches = Math.max(row.total_switches, existingSwitches);
        row.total_apps = Math.max(row.total_apps, existingApps);

        // Optimization: Skip upserting if data hasn't changed to save DB write usage
        if (row.total_switches === existingSwitches && row.total_apps === existingApps) {
          row._unchanged = true;
        }
      }
    }

    let appInserted = 0;
    let websiteInserted = 0;
    let summaryInserted = 0;
    const appErrors: string[] = [];
    const websiteErrors: string[] = [];
    const summaryErrors: string[] = [];

    if (mergedAppRows.length > 0) {
      const rowsToUpsert = isCumulative ? mergedAppRows.filter(r => !r._unchanged) : mergedAppRows;
      if (rowsToUpsert.length > 0) {
        const batchSize = 500;
        for (let i = 0; i < rowsToUpsert.length; i += batchSize) {
          const batch = rowsToUpsert.slice(i, i + batchSize).map(r => {
            const { _unchanged, ...clean } = r;
            return { ...clean, updated_at: received_at };
          });
          const { error } = await supabase
            .from('screentime_daily_app_stats')
            .upsert(batch, { onConflict: 'user_id,date,source,device_id,platform,app_name' });

          if (error) {
            console.error(`Error inserting app stats batch ${Math.floor(i / batchSize) + 1}:`, error);
            appErrors.push(`Batch ${Math.floor(i / batchSize) + 1}: ${error.message}`);
          } else {
            appInserted += batch.length;
          }
        }
      }
    }

    if (mergedWebsiteRows.length > 0) {
      const rowsToUpsert = isCumulative ? mergedWebsiteRows.filter(r => !r._unchanged) : mergedWebsiteRows;
      if (rowsToUpsert.length > 0) {
        const batchSize = 500;
        for (let i = 0; i < rowsToUpsert.length; i += batchSize) {
          const batch = rowsToUpsert.slice(i, i + batchSize).map(r => {
            const { _unchanged, ...clean } = r;
            return { ...clean, updated_at: received_at };
          });
          const { error } = await supabase
            .from('screentime_daily_website_stats')
            .upsert(batch, { onConflict: 'user_id,date,source,device_id,platform,domain' });

          if (error) {
            console.error(`Error inserting website stats batch ${Math.floor(i / batchSize) + 1}:`, error);
            websiteErrors.push(`Batch ${Math.floor(i / batchSize) + 1}: ${error.message}`);
          } else {
            websiteInserted += batch.length;
          }
        }
      }
    }

    if (mergedSummaryRows.length > 0) {
      const rowsToUpsert = isCumulative ? mergedSummaryRows.filter(r => !r._unchanged) : mergedSummaryRows;
      if (rowsToUpsert.length > 0) {
        const batchSize = 500;
        for (let i = 0; i < rowsToUpsert.length; i += batchSize) {
          const batch = rowsToUpsert.slice(i, i + batchSize).map(r => {
            const { _unchanged, ...clean } = r;
            return { ...clean, updated_at: received_at };
          });
          const { error } = await supabase
            .from('screentime_daily_summary')
            .upsert(batch, { onConflict: 'user_id,date,source,device_id,platform' });

          if (error) {
            console.error(`Error inserting summary batch ${Math.floor(i / batchSize) + 1}:`, error);
            summaryErrors.push(`Batch ${Math.floor(i / batchSize) + 1}: ${error.message}`);
          } else {
            summaryInserted += batch.length;
          }
        }
      }
    }

    // Optional read-back verification for iOS Shortcut uploads (helps debug “success but nothing inserted”).
    // Only runs when explicitly enabled, or when using activity_summary and nothing was written.
    const shouldVerify =
      debugEnabled ||
      (payload.activity_summary && appInserted + websiteInserted + summaryInserted === 0);

    let verify: null | {
      app_rows_found: number;
      website_rows_found: number;
      summary_rows_found: number;
      activity_date_used?: string;
      parsed_activity_items?: number;
      keys: { user_id: string; date: string | null; source: string; device_id: string; platform: string };
      function_version: string;
    } = null;

    if (shouldVerify) {
      const checkDate = activitySummaryDateUsed || (payload.date ? parseDateToDateString(payload.date) : null);

      const baseKeys = {
        user_id: payload.user_id,
        date: checkDate,
        source,
        device_id: deviceId,
        platform,
      };

      // If we don't know which date was targeted, skip DB checks but still return keys/version.
      if (checkDate) {
        const [{ count: appCount }, { count: webCount }, { count: sumCount }] = await Promise.all([
          (supabase.from('screentime_daily_app_stats') as any)
            .select('id', { count: 'exact', head: true } as any)
            .eq('user_id', payload.user_id)
            .eq('date', checkDate)
            .eq('source', source)
            .eq('device_id', deviceId)
            .eq('platform', platform),
          (supabase.from('screentime_daily_website_stats') as any)
            .select('id', { count: 'exact', head: true } as any)
            .eq('user_id', payload.user_id)
            .eq('date', checkDate)
            .eq('source', source)
            .eq('device_id', deviceId)
            .eq('platform', platform),
          (supabase.from('screentime_daily_summary') as any)
            .select('id', { count: 'exact', head: true } as any)
            .eq('user_id', payload.user_id)
            .eq('date', checkDate)
            .eq('source', source)
            .eq('device_id', deviceId)
            .eq('platform', platform),
        ]);

        verify = {
          app_rows_found: appCount ?? 0,
          website_rows_found: webCount ?? 0,
          summary_rows_found: sumCount ?? 0,
          activity_date_used: activitySummaryDateUsed ?? undefined,
          parsed_activity_items: payload.activity_summary ? parsedActivityItemsCount : undefined,
          keys: baseKeys,
          function_version: FUNCTION_VERSION,
        };
      } else {
        verify = {
          app_rows_found: 0,
          website_rows_found: 0,
          summary_rows_found: 0,
          activity_date_used: activitySummaryDateUsed ?? undefined,
          parsed_activity_items: payload.activity_summary ? parsedActivityItemsCount : undefined,
          keys: baseKeys,
          function_version: FUNCTION_VERSION,
        };
      }
    }

    const appUnchanged = mergedAppRows.filter(r => r._unchanged).length;
    const websiteUnchanged = mergedWebsiteRows.filter(r => r._unchanged).length;
    const summaryUnchanged = mergedSummaryRows.filter(r => r._unchanged).length;

    if (appErrors.length > 0 || websiteErrors.length > 0 || summaryErrors.length > 0) {
      return new Response(
        JSON.stringify({
          success: true,
          warning: 'Some batches failed',
          inserted: {
            apps: appInserted,
            websites: websiteInserted,
            summaries: summaryInserted,
          },
          unchanged: {
            apps: appUnchanged,
            websites: websiteUnchanged,
            summaries: summaryUnchanged,
          },
          processed: {
            apps: mergedAppRows.length,
            websites: mergedWebsiteRows.length,
            summaries: mergedSummaryRows.length,
          },
          total: {
            apps: mergedAppRows.length,
            websites: mergedWebsiteRows.length,
            summaries: mergedSummaryRows.length,
          },
          upload_date: upload_date ?? undefined,
          upload_time: upload_time ?? undefined,
          uploaded_at: uploaded_at ?? undefined,
          received_at,
          verify: verify ?? undefined,
          errors: {
            apps: appErrors,
            websites: websiteErrors,
            summaries: summaryErrors,
          },
        }),
        { status: 207, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        inserted: {
          apps: appInserted,
          websites: websiteInserted,
          summaries: summaryInserted,
        },
        unchanged: {
          apps: appUnchanged,
          websites: websiteUnchanged,
          summaries: summaryUnchanged,
        },
        processed: {
          apps: mergedAppRows.length,
          websites: mergedWebsiteRows.length,
          summaries: mergedSummaryRows.length,
        },
        total: {
          apps: mergedAppRows.length,
          websites: mergedWebsiteRows.length,
          summaries: mergedSummaryRows.length,
        },
        upload_date: upload_date ?? undefined,
        upload_time: upload_time ?? undefined,
        uploaded_at: uploaded_at ?? undefined,
        received_at,
        verify: verify ?? undefined,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Error:', err);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
