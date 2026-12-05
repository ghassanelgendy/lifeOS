export const APP_CATEGORIES = [
  'Social',
  'Communication',
  'Entertainment',
  'Productivity',
  'Development',
  'Utilities',
  'Media',
  'Finance',
  'Health',
  'System',
  'Cloud',
  'Navigation',
  'Gaming',
  'Web Browsing',
  'Shopping',
  'Food',
  'Education',
  'Religion',
  'News',
  'Uncategorized',
] as const;

export type AppCategory = (typeof APP_CATEGORIES)[number];

export type AppCategorySource =
  | 'override'
  | 'curated'
  | 'os'
  | 'stored'
  | 'keyword'
  | 'history'
  | 'none';

export interface AppInput {
  appName: string;
  processPath?: string | null;
  platform?: string | null;
  storedCategory?: string | null;
  osCategory?: string | null;
}

export interface AppClassification {
  category: string;
  confidence: number;
  source: AppCategorySource;
}

const PACKAGE_LIKE_RE = /^[a-zA-Z]\w*(\.\w+)+$/;
const EXECUTABLE_SUFFIX_RE = /\.(exe|app)$/i;

export function normalizeAppName(s: string): string {
  return (s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/\.(exe|app)$/, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPackageLike(s: string): boolean {
  if (!s || s.includes('/') || s.includes('\\')) return false;
  if (EXECUTABLE_SUFFIX_RE.test(s)) return false;
  return PACKAGE_LIKE_RE.test(s);
}

export function packageId(i: AppInput): string | null {
  const raw = (i.processPath ?? '').trim();
  if (!raw) return null;
  const plat = (i.platform ?? '').trim().toLowerCase();
  if (plat !== '' && plat !== 'android') return null;
  if (!isPackageLike(raw)) return null;
  return raw.toLowerCase();
}

export function appKeys(i: AppInput): string[] {
  const keys: string[] = [];
  const pkg = packageId(i);
  if (pkg) keys.push('pkg:' + pkg);
  const norm = normalizeAppName(i.appName);
  if (norm) keys.push('name:' + norm);
  return keys;
}

const RAW_CURATED_PACKAGES: ReadonlyArray<readonly [AppCategory, readonly string[]]> = [
  [
    'Social',
    [
      'com.zhiliaoapp.musically',
      'com.zhiliaoapp.musically.go',
      'com.ss.android.ugc.trill',
      'com.instagram.android',
      'com.instagram.barcelona',
      'com.facebook.katana',
      'com.facebook.lite',
      'com.snapchat.android',
      'com.twitter.android',
      'com.reddit.frontpage',
      'com.linkedin.android',
      'com.pinterest',
    ],
  ],
  [
    'Communication',
    [
      'com.whatsapp',
      'com.whatsapp.w4b',
      'com.facebook.orca',
      'org.telegram.messenger',
      'org.thoughtcrime.securesms',
      'com.discord',
      'com.google.android.apps.messaging',
      'com.google.android.dialer',
      'com.google.android.gm',
      'com.microsoft.office.outlook',
      'com.microsoft.teams',
      'us.zoom.videomeetings',
    ],
  ],
  [
    'Entertainment',
    [
      'com.google.android.youtube',
      'com.google.android.apps.youtube.music',
      'com.netflix.mediaclient',
      'com.spotify.music',
      'com.anghami',
      'tv.twitch.android.app',
    ],
  ],
  [
    'Navigation',
    [
      'com.google.android.apps.maps',
      'com.waze',
      'com.ubercab',
      'com.careem.acma',
      'sinet.startup.inDriver',
    ],
  ],
  ['Food', ['com.talabat']],
  [
    'Shopping',
    [
      'com.amazon.mShop.android.shopping',
      'com.noon.buyerapp',
      'com.jumia.android',
    ],
  ],
  ['Finance', ['com.egyptianbanks.instapay']],
  ['Education', ['com.duolingo']],
  [
    'Media',
    [
      'com.google.android.apps.photos',
      'com.canva.editor',
      'com.lemon.lvoverseas',
    ],
  ],
  ['Cloud', ['com.google.android.apps.docs']],
  [
    'Productivity',
    [
      'com.openai.chatgpt',
      'com.anthropic.claude',
      'notion.id',
    ],
  ],
  [
    'Gaming',
    [
      'com.tencent.ig',
      'com.dts.freefireth',
      'com.supercell.clashofclans',
      'com.king.candycrushsaga',
      'com.roblox.client',
    ],
  ],
  ['Web Browsing', ['com.android.chrome']],
  ['System', ['com.android.vending', 'com.android.settings']],
];

const CURATED_PACKAGES = new Map<string, AppCategory>();
for (const [category, ids] of RAW_CURATED_PACKAGES) {
  for (const id of ids) {
    CURATED_PACKAGES.set(id.toLowerCase(), category);
  }
}

const RAW_CURATED_NAMES: ReadonlyArray<readonly [AppCategory, readonly string[]]> = [
  [
    'Development',
    [
      'code',
      'cursor',
      'windowsterminal',
      'notepad',
      'jetbrains-toolbox',
      'githubdesktop',
      'powershell',
      'visual studio code',
      'vscode',
    ],
  ],
  [
    'Productivity',
    [
      'icloudpasswords',
      'icloudpasswordsextensionhelper',
      'excel',
      'powerpnt',
      'powerpoint',
      'word',
      'onenote',
      'outlook',
      'notes',
      'reminders',
      'calendar',
      'google calendar',
      'shortcuts',
      'zoho desk',
      'gemini',
      'chatgpt',
      'notion',
      'claude',
    ],
  ],
  [
    'Utilities',
    [
      'snippingtool',
      'winrar',
      'calculator',
      'cleanmgr',
      'disk cleanup',
      'ana vodafone',
      'my orange',
      'my etisalat',
      'my we',
      'vodafone',
    ],
  ],
  [
    'Entertainment',
    [
      'vlc',
      'applemusic',
      'apple music',
      'itunes',
      'music',
      'youtube',
      'youtube music',
      'netflix',
      'spotify',
      'twitch',
      'anghami',
      'shahid',
      'watch it',
      'يوتيوب',
    ],
  ],
  [
    'Communication',
    [
      'whatsapp.root',
      'whatsapp',
      'wa business',
      'messages',
      'mail',
      'facetime',
      'telegram',
      'signal',
      'discord',
      'slack',
      'phone',
      'incallservice',
      'messenger',
      'facebook messenger',
      'zoom',
      'microsoft teams',
      'gmail',
      'واتساب',
      'تيليجرام',
      'الهاتف',
      'الرسائل',
    ],
  ],
  [
    'Web Browsing',
    [
      'safari',
      'msedge',
      'chrome',
      'firefox',
      'explorer',
      'shellexperiencehost',
      'msiexec',
      'startmenuexperiencehost',
      'web',
    ],
  ],
  [
    'Social',
    [
      'tiktok',
      'tiktok lite',
      'instagram',
      'facebook',
      'facebook lite',
      'twitter',
      'x',
      'linkedin',
      'reddit',
      'snapchat',
      'threads',
      'bereal',
      'tinder',
      'تيك توك',
      'فيسبوك',
      'انستجرام',
      'سناب شات',
    ],
  ],
  [
    'Media',
    [
      'photoshop',
      'capcut',
      'snapseed',
      'picsart',
      'photos',
      'vn',
      'edits',
      'premiere',
      'after effects',
      'lightroom',
      'camera',
      'gallery',
      'paint',
      'mspaint',
      'الكاميرا',
    ],
  ],
  [
    'Finance',
    [
      'qnb bebasata',
      'myfawry',
      'thndr',
      'instapay',
      'fawry',
      'valu',
      'telda',
      'ana vodafone cash',
    ],
  ],
  [
    'Health',
    [
      'health',
      'huawei health',
      'apple health',
      'fitness',
      'strava',
    ],
  ],
  [
    'System',
    [
      'settings',
      'clock',
      'app store',
      'softwareupdate',
      'applicationframehost',
      'shellhost',
      'searchhost',
      'pickerhost',
      'credentialuibroker',
      'lockapp',
      'user authentication',
      'authkituiservice',
      'ctnotifyuiservice',
      'synetpenh',
      'keyboarddrv',
      'vedetector',
      'rdcfg',
      'mmc',
      'compil32',
      'mspcmanager',
      'screentimeunlock',
      'chronos-screentime',
      'lifeos',
      'appledevices',
      'olk',
      'openwith',
      'google play store',
      'play store',
      'الاعدادات',
    ],
  ],
  [
    'Cloud',
    [
      'icloudhome',
      'drive',
      'dropbox',
      'onedrive',
      'google drive',
    ],
  ],
  [
    'Navigation',
    [
      'google maps',
      'maps',
      'waze',
      'apple maps',
      'uber',
      'careem',
      'indrive',
      'didi',
      'swvl',
      'الخرائط',
    ],
  ],
  [
    'Gaming',
    [
      'ld',
      'steam',
      'epic games',
      'pubg mobile',
      'free fire',
      'roblox',
      'candy crush saga',
      'chess com',
    ],
  ],
  ['Food', ['talabat', 'elmenus', 'breadfast', 'طلبات']],
  ['Shopping', ['noon', 'amazon', 'jumia', 'olx', 'shein', 'temu']],
  ['Education', ['duolingo', 'udemy', 'coursera']],
  ['Religion', ['quran', 'القران الكريم', 'muslim pro']],
];

const DISTINCTIVE = new Set<string>(
  [
    'whatsapp',
    'telegram',
    'tiktok',
    'instagram',
    'facebook',
    'snapchat',
    'youtube',
    'netflix',
    'spotify',
    'anghami',
    'discord',
    'linkedin',
    'reddit',
    'talabat',
    'duolingo',
    'photoshop',
    'lightroom',
    'quran',
    'roblox',
    'amazon',
    'jumia',
  ].map(normalizeAppName)
);

const CURATED_NAMES = new Map<string, AppCategory>();
const CURATED_PREFIXES: Array<readonly [string, AppCategory]> = [];

for (const [category, names] of RAW_CURATED_NAMES) {
  for (const name of names) {
    const norm = normalizeAppName(name);
    if (!norm) continue;
    CURATED_NAMES.set(norm, category);
    if (norm.includes(' ') || DISTINCTIVE.has(norm)) {
      CURATED_PREFIXES.push([norm, category]);
    }
  }
}

CURATED_PREFIXES.sort((a, b) => b[0].length - a[0].length);

export function curatedApp(i: AppInput): AppClassification | null {
  const pkg = packageId(i);
  if (pkg) {
    const byPkg = CURATED_PACKAGES.get(pkg);
    if (byPkg) return { category: byPkg, confidence: 0.98, source: 'curated' };
  }

  const trimmedName = (i.appName ?? '').trim();
  if (isPackageLike(trimmedName)) {
    const byNamePkg = CURATED_PACKAGES.get(trimmedName.toLowerCase());
    if (byNamePkg) return { category: byNamePkg, confidence: 0.98, source: 'curated' };
  }

  const norm = normalizeAppName(i.appName);
  if (!norm) return null;

  const exact = CURATED_NAMES.get(norm);
  if (exact) return { category: exact, confidence: 0.95, source: 'curated' };

  for (const [prefix, category] of CURATED_PREFIXES) {
    if (norm.startsWith(prefix + ' ')) {
      return { category, confidence: 0.9, source: 'curated' };
    }
  }

  return null;
}

const OS_CATEGORY_MAP = new Map<string, AppCategory>([
  ['game', 'Gaming'],
  ['audio', 'Entertainment'],
  ['video', 'Entertainment'],
  ['image', 'Media'],
  ['social', 'Social'],
  ['news', 'News'],
  ['maps', 'Navigation'],
  ['productivity', 'Productivity'],
  ['accessibility', 'Utilities'],
]);

const RAW_KEYWORD_GROUPS: ReadonlyArray<readonly [AppCategory, readonly string[]]> = [
  ['Gaming', ['game', 'games', 'gaming', 'steam', 'epic', 'العاب']],
  [
    'Development',
    ['code', 'studio', 'terminal', 'powershell', 'git', 'github', 'bash', 'xcode', 'intellij'],
  ],
  ['Religion', ['quran', 'azkar', 'athan', 'prayer', 'قران', 'اذكار']],
  [
    'Finance',
    [
      'bank',
      'banking',
      'wallet',
      'pay',
      'finance',
      'payment',
      'money',
      'fawry',
      'thndr',
      'instapay',
      'بنك',
    ],
  ],
  ['Health', ['pharmacy', 'clinic', 'fitness', 'gym', 'health', 'workout']],
  [
    'Communication',
    [
      'mail',
      'email',
      'messenger',
      'messages',
      'whatsapp',
      'telegram',
      'signal',
      'chat',
      'sms',
      'outlook',
      'gmail',
    ],
  ],
  ['Social', ['social', 'facebook', 'twitter', 'instagram', 'linkedin', 'snapchat', 'tiktok']],
  [
    'Web Browsing',
    [
      'browser',
      'chrome',
      'firefox',
      'edge',
      'safari',
      'brave',
      'opera',
      'samsung internet',
      'متصفح',
    ],
  ],
  ['Navigation', ['maps', 'map', 'navigation', 'gps', 'directions']],
  [
    'Productivity',
    [
      'notes',
      'note',
      'memo',
      'word',
      'excel',
      'calendar',
      'reminder',
      'reminders',
      'todo',
      'tasks',
      'documents',
    ],
  ],
  ['Entertainment', ['music', 'spotify', 'itunes', 'streaming']],
  [
    'Media',
    [
      'camera',
      'photo',
      'photos',
      'gallery',
      'video',
      'player',
      'vlc',
      'movie',
      'movies',
      'picture',
      'pictures',
    ],
  ],
  ['Cloud', ['drive', 'onedrive', 'dropbox', 'cloud', 'icloud', 'backup']],
  ['Utilities', ['vpn', 'calculator', 'utility', 'tools', 'cleaner', 'snipping']],
  ['System', ['launcher', 'keyboard', 'settings', 'control panel', 'system', 'windows']],
];

const KEYWORD_GROUPS: ReadonlyArray<readonly [AppCategory, readonly string[]]> =
  RAW_KEYWORD_GROUPS.map(([category, words]) => [
    category,
    words.map(normalizeAppName),
  ]);

function canonicalizeStoredCategory(cat: string): string {
  const trimmed = cat.trim();
  if (trimmed === 'Browsing' || trimmed === 'WebBrowsing') {
    return 'Web Browsing';
  }
  return trimmed;
}

export function classifyApp(
  i: AppInput,
  overrides?: Record<string, string>,
  fallback?: (i: AppInput) => AppClassification | null
): AppClassification {
  if (overrides) {
    for (const key of appKeys(i)) {
      if (Object.prototype.hasOwnProperty.call(overrides, key)) {
        const value = overrides[key];
        if (typeof value === 'string' && value.trim() !== '') {
          return { category: value.trim(), confidence: 1, source: 'override' };
        }
      }
    }
  }

  const curated = curatedApp(i);
  if (curated) return curated;

  if (i.osCategory) {
    const osMapped = OS_CATEGORY_MAP.get(i.osCategory.trim().toLowerCase());
    if (osMapped) {
      return { category: osMapped, confidence: 0.8, source: 'os' };
    }
  }

  if (i.storedCategory) {
    const stored = canonicalizeStoredCategory(i.storedCategory);
    if (stored && stored !== 'Uncategorized') {
      const legacy = canonicalizeStoredCategory(legacyGuess(i.appName));
      if (stored !== legacy) {
        return { category: stored, confidence: 0.7, source: 'stored' };
      }
    }
  }

  const norm = normalizeAppName(i.appName);
  if (norm) {
    const padded = ' ' + norm + ' ';
    for (const [category, keywords] of KEYWORD_GROUPS) {
      for (const kw of keywords) {
        if (padded.includes(' ' + kw + ' ')) {
          return { category, confidence: 0.6, source: 'keyword' };
        }
      }
    }
  }

  let pkg = packageId(i);
  if (!pkg) {
    const trimmedName = (i.appName ?? '').trim();
    if (isPackageLike(trimmedName)) {
      pkg = trimmedName.toLowerCase();
    }
  }
  if (pkg) {
    const segments = pkg.split('.');
    if (segments.includes('game') || segments.includes('games')) {
      return { category: 'Gaming', confidence: 0.6, source: 'keyword' };
    }
    if (pkg.startsWith('com.android.')) {
      return { category: 'System', confidence: 0.5, source: 'keyword' };
    }
  }

  if (fallback) {
    const fb = fallback(i);
    if (fb !== null && fb !== undefined) {
      return fb;
    }
  }

  return { category: 'Uncategorized', confidence: 0, source: 'none' };
}

export function uploadCategory(
  i: AppInput,
  providedCategory: string | null | undefined
): string {
  const curated = curatedApp(i);
  if (curated) return curated.category;
  const trimmed = (providedCategory ?? '').trim();
  if (trimmed && trimmed !== 'Uncategorized') {
    return trimmed;
  }
  return 'Uncategorized';
}

const DOMAIN_RULES: Array<readonly [string, AppCategory]> = (
  [
    ['tiktok.com', 'Social'],
    ['instagram.com', 'Social'],
    ['facebook.com', 'Social'],
    ['x.com', 'Social'],
    ['twitter.com', 'Social'],
    ['reddit.com', 'Social'],
    ['linkedin.com', 'Social'],
    ['youtube.com', 'Entertainment'],
    ['netflix.com', 'Entertainment'],
    ['twitch.tv', 'Entertainment'],
    ['web.whatsapp.com', 'Communication'],
    ['mail.google.com', 'Communication'],
    ['github.com', 'Development'],
    ['amazon.eg', 'Shopping'],
    ['noon.com', 'Shopping'],
    ['jumia.com.eg', 'Shopping'],
  ] as Array<readonly [string, AppCategory]>
).sort((a, b) => b[0].length - a[0].length);

export function categoryForDomain(domain: string): string | null {
  let host = (domain ?? '').trim().toLowerCase();
  if (host.startsWith('www.')) {
    host = host.slice(4);
  }
  if (!host) return null;

  for (const [d, category] of DOMAIN_RULES) {
    if (host === d || host.endsWith('.' + d)) {
      return category;
    }
  }

  return null;
}

const BROWSER_PACKAGES = new Set<string>([
  'com.android.chrome',
  'com.chrome.beta',
  'org.mozilla.firefox',
  'com.microsoft.emmx',
  'com.sec.android.app.sbrowser',
  'com.opera.browser',
  'com.opera.mini.native',
  'com.brave.browser',
]);

const BROWSER_TOKENS: readonly string[] = [
  'browser',
  'chrome',
  'firefox',
  'safari',
  'opera',
  'brave',
  'msedge',
  'microsoft edge',
  'samsung internet',
];

export function isBrowserApp(
  appName: string,
  processPath?: string | null
): boolean {
  const proc = (processPath ?? '').trim().toLowerCase();
  if (proc && BROWSER_PACKAGES.has(proc)) return true;

  const rawName = (appName ?? '').trim().toLowerCase();
  if (rawName && BROWSER_PACKAGES.has(rawName)) return true;

  const n = normalizeAppName(appName);
  if (!n) return false;
  if (n === 'arc' || n === 'edge') return true;

  const padded = ' ' + n + ' ';
  for (const token of BROWSER_TOKENS) {
    if (padded.includes(' ' + token + ' ')) return true;
  }

  return false;
}

export function legacyGuess(appName: string): string {
  const normalized = (appName || '').toLowerCase().trim();
  if (/code|editor|ide|studio|dev/i.test(normalized)) return 'Development';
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
