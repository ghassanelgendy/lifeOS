import type {
  CheckerEvent,
  ErrorClass,
  LoadProgress,
  Microphone,
  Tilawa,
  TilawaModelInfo,
  TilawaSession,
  TrackerState,
  WordRef,
} from '@tilawa/core';
import type { PreparedMicrophone } from '@tilawa/core/web';
import { Capacitor } from '@capacitor/core';
import type { AppLanguage } from './i18n';

export type TilawaTierPreference = 'auto' | 'full' | 'lite';

export interface TilawaCacheSummary {
  supported: boolean;
  cachedKeys: string[];
  hasModel: boolean;
  hasReference: boolean;
  totalBytes: number;
}

export interface RecitationMistake {
  id: string;
  errorClass: ErrorClass;
  state: CheckerEvent['state'];
  location: WordRef;
  expected?: string;
  observed?: string;
  confidence: number;
  timeMs: number;
}

export interface WordToken {
  /** 1-based word index aligned with Tilawa's `WordRef.word`. */
  index: number;
  /** Original Uthmani word text (may include trailing waqf sign). */
  text: string;
}

const TILAWA_CACHE_NAME = 'tilawa-models';

/** Standalone Quranic pause/rub/sajdah marks that are not spoken words in Tilawa's reference. */
const STANDALONE_WAQF_RE = /^[\u06D6-\u06ED\u06DD\u06DE\u06E9]+$/;

/**
 * Split Uthmani ayah text into 1-based spoken word tokens aligned with Tilawa's `WordRef.word`.
 * Standalone waqf pause symbols (e.g. ۖ ۗ ۚ ۞ ۩) are attached to the preceding word rather than
 * shifting subsequent 1-based word indices.
 */
export function splitAyahWords(textUthmani: string): WordToken[] {
  const raw = textUthmani.trim().split(/\s+/).filter(Boolean);
  const tokens: WordToken[] = [];
  for (const part of raw) {
    if (STANDALONE_WAQF_RE.test(part)) {
      if (tokens.length > 0) {
        tokens[tokens.length - 1] = {
          ...tokens[tokens.length - 1],
          text: `${tokens[tokens.length - 1].text} ${part}`,
        };
      }
      continue;
    }
    tokens.push({ index: tokens.length + 1, text: part });
  }
  return tokens;
}

/** Compare two Quran word references chronologically (`< 0`, `0`, or `> 0`). */
export function compareWordRef(a: WordRef, b: WordRef): number {
  if (a.surah !== b.surah) return a.surah - b.surah;
  if (a.ayah !== b.ayah) return a.ayah - b.ayah;
  return a.word - b.word;
}

export function isSameWord(a: WordRef | null | undefined, b: WordRef | null | undefined): boolean {
  if (!a || !b) return false;
  return a.surah === b.surah && a.ayah === b.ayah && a.word === b.word;
}

export function isWordBeforeOrEqual(word: WordRef, cursor: WordRef | null | undefined): boolean {
  if (!cursor) return false;
  return compareWordRef(word, cursor) <= 0;
}

/**
 * Upsert a Tilawa `CheckerEvent` by `id` so transitions (`suspected` -> `confirmed` / `resolved` / `uncertain`)
 * update in place while preserving chronological order.
 */
export function mergeCheckerEvent(list: RecitationMistake[], ev: CheckerEvent): RecitationMistake[] {
  const nextItem: RecitationMistake = {
    id: ev.id,
    errorClass: ev.errorClass,
    state: ev.state,
    location: ev.location,
    expected: ev.expected,
    observed: ev.observed,
    confidence: ev.confidence,
    timeMs: ev.timeMs,
  };
  const idx = list.findIndex((m) => m.id === ev.id);
  if (idx === -1) return [...list, nextItem];
  const copy = list.slice();
  copy[idx] = nextItem;
  return copy;
}

const ERROR_LABELS: Record<
  'wrong_word' | 'omitted_word' | 'added_word' | 'skipped_passage' | 'pronunciation',
  Record<AppLanguage, string>
> = {
  wrong_word: {
    en: 'Wrong word',
    ar: 'كلمة خاطئة',
    'ar-EG': 'كلمة غلط',
  },
  omitted_word: {
    en: 'Omitted word',
    ar: 'كلمة محذوفة',
    'ar-EG': 'كلمة ناقصة',
  },
  added_word: {
    en: 'Extra word',
    ar: 'كلمة زائدة',
    'ar-EG': 'كلمة زيادة',
  },
  skipped_passage: {
    en: 'Skipped passage',
    ar: 'تجاوز مقطع',
    'ar-EG': 'عدّيت جزء',
  },
  pronunciation: {
    en: 'Pronunciation note',
    ar: 'ملاحظة نطق',
    'ar-EG': 'ملاحظة نطق',
  },
};

export function formatTilawaErrorClass(errorClass: ErrorClass, lang: AppLanguage): string {
  if (
    errorClass === 'wrong_word' ||
    errorClass === 'omitted_word' ||
    errorClass === 'added_word' ||
    errorClass === 'skipped_passage'
  ) {
    return ERROR_LABELS[errorClass][lang] ?? ERROR_LABELS[errorClass].en;
  }
  return ERROR_LABELS.pronunciation[lang] ?? ERROR_LABELS.pronunciation.en;
}

const TRACKER_LABELS: Record<TrackerState, Record<AppLanguage, string>> = {
  acquiring: {
    en: 'Listening…',
    ar: 'جارٍ التعرف على الموضع…',
    'ar-EG': 'بسمع وبحدد مكانك…',
  },
  locked: {
    en: 'Following live',
    ar: 'متابعة مباشرة',
    'ar-EG': 'ماشي معاك كلمة بكلمة',
  },
  ambiguous: {
    en: 'Matching verse…',
    ar: 'آية متشابهة…',
    'ar-EG': 'في آية متشابهة…',
  },
  lost: {
    en: 'Position lost — keep reciting',
    ar: 'فُقد الموضع — واصل التلاوة',
    'ar-EG': 'التتبع اتلخبط — كمّل قراءة',
  },
};

export function formatTrackerState(state: TrackerState, lang: AppLanguage): string {
  return TRACKER_LABELS[state][lang] ?? TRACKER_LABELS[state].en;
}

export function formatTilawaFailure(err: unknown, lang: AppLanguage): string {
  const name = err instanceof Error ? err.name : '';
  const message = err instanceof Error ? err.message : String(err ?? '');
  const reason = (err as { reason?: string } | null)?.reason;

  if (name === 'AbortError') {
    return lang === 'en' ? 'Download cancelled.' : 'تم إلغاء التنزيل.';
  }
  if (name === 'MicrophoneError' || reason === 'denied' || reason === 'unavailable' || reason === 'insecure-context') {
    if (reason === 'denied') {
      if (lang === 'ar-EG') return 'لازم تسمح بصلاحية المايكروفون من إعدادات الجهاز عشان التسميع يشتغل.';
      if (lang === 'ar') return 'يرجى السماح بصلاحية الميكروفون من إعدادات الجهاز لبدء التسميع.';
      return 'Microphone access was denied. Enable microphone permission in your device or browser settings.';
    }
    if (reason === 'insecure-context') {
      if (lang === 'en') return 'Live microphone requires HTTPS or localhost.';
      return 'التسميع المباشر يتطلب اتصالاً آمناً (HTTPS أو داخل التطبيق).';
    }
    if (lang === 'ar-EG') return 'مش قادر أوصل للمايكروفون على الجهاز ده.';
    if (lang === 'ar') return 'تعذر الوصول إلى الميكروفون على هذا الجهاز.';
    return 'No microphone is available on this device.';
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (lang === 'ar-EG') {
      return 'مفيش نت حالياً. نزّل النموذج مرة واحدة وأنت متصل وبعدها هيشتغل 100% أوفلاين.';
    }
    if (lang === 'ar') {
      return 'لا يوجد اتصال بالإنترنت. قم بتنزيل النموذج مرة واحدة ثم سيعمل دون إنترنت بنسبة 100%.';
    }
    return 'You are offline. Connect once to download the ~68 MB ONNX model — after that it runs 100% offline.';
  }

  if (name === 'ModelIntegrityError') {
    return lang === 'en'
      ? 'Model verification failed. Please retry the download.'
      : 'فشل التحقق من سلامة النموذج. يرجى إعادة المحاولة.';
  }

  if (isTilawaNetworkError(err)) {
    // Keep the technical detail: it names the stage or file that failed.
    if (lang === 'ar-EG') return `التحميل وقع. اتأكد من النت وجرّب تاني. (${message})`;
    if (lang === 'ar') return `فشل التنزيل. تحقق من الاتصال ثم أعد المحاولة. (${message})`;
    return `Download failed. Check your connection and try again. (${message})`;
  }

  return message || (lang === 'en' ? 'Could not start live recitation.' : 'تعذر بدء التسميع المباشر.');
}

/** Inspect Cache API storage used by `@tilawa/core/web` (`tilawa-models`). */
export async function inspectTilawaCache(): Promise<TilawaCacheSummary> {
  if (typeof caches === 'undefined') {
    return { supported: false, cachedKeys: [], hasModel: false, hasReference: false, totalBytes: 0 };
  }
  try {
    const cache = await caches.open(TILAWA_CACHE_NAME);
    const reqs = await cache.keys();
    const cachedKeys: string[] = [];
    let totalBytes = 0;
    for (const req of reqs) {
      const pathname = new URL(req.url).pathname.slice(1);
      cachedKeys.push(pathname);
      const res = await cache.match(req);
      const len = Number(res?.headers.get('content-length') || 0);
      if (Number.isFinite(len) && len > 0) totalBytes += len;
    }
    const hasModel = cachedKeys.some((k) => k.includes('spliced-clean'));
    const hasReference = cachedKeys.some((k) => k.includes('ref-'));
    return { supported: true, cachedKeys, hasModel, hasReference, totalBytes };
  } catch {
    return { supported: false, cachedKeys: [], hasModel: false, hasReference: false, totalBytes: 0 };
  }
}

export async function clearTilawaCache(): Promise<void> {
  await disposeTilawaEngine();
  if (typeof caches !== 'undefined') {
    await caches.delete(TILAWA_CACHE_NAME).catch(() => {});
  }
}

/** The deployed web app, for builds that aren't served from it (iOS, Android, desktop). */
const HOSTED_APP_ORIGIN = 'https://life-os-tan.vercel.app';
const TILAWA_ORIGIN_BASE = 'https://tilawa.dev/v1/';

/**
 * Where to download the model and reference from, best first. Some networks time out reaching
 * tilawa.dev, so our own domain relays it (see the `/tilawa` rewrite in vercel.json); the direct
 * address stays as the fallback.
 */
export function tilawaAssetBases(origin: string, packagedApp: boolean): string[] {
  return [`${packagedApp ? HOSTED_APP_ORIGIN : origin}/tilawa/`, TILAWA_ORIGIN_BASE];
}

/** Messages browsers and the model loader use when a download fails in transit. */
const NETWORK_FAILURE_RE =
  /failed to fetch|load failed|networkerror|network (error|request failed|connection was lost)|dynamically imported module|importing a module script failed|truncated|\b(408|429|5\d\d) fetching/i;

export function isTilawaNetworkError(err: unknown): boolean {
  if (err instanceof Error && err.name === 'AbortError') return false;
  const message = err instanceof Error ? err.message : String(err ?? '');
  return NETWORK_FAILURE_RE.test(message);
}

const RETRY_DELAYS_MS = [1_000, 3_000];

/**
 * Retry a model load that failed in transit. Files that already downloaded and passed their
 * checksum stay in the cache, so a retry only fetches what is still missing.
 */
export async function withNetworkRetry<T>(
  load: () => Promise<T>,
  signal?: AbortSignal,
  delays: readonly number[] = RETRY_DELAYS_MS,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await load();
    } catch (err) {
      if (attempt >= delays.length || signal?.aborted || !isTilawaNetworkError(err)) throw err;
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
      if (signal?.aborted) throw err;
    }
  }
}

// Singleton ONNX engine cached across takes so switching surahs / restarting is instant.
let cachedEngine: Tilawa | null = null;
let cachedTier: TilawaTierPreference | null = null;
let tilawaWebPromise: Promise<typeof import('@tilawa/core/web')> | null = null;

/** Lazy-load `@tilawa/core/web` only when the Quran Live Recitation tab is opened. */
export function loadTilawaWebModule(): Promise<typeof import('@tilawa/core/web')> {
  if (!tilawaWebPromise) {
    tilawaWebPromise = import('@tilawa/core/web').catch((err) => {
      // Don't keep a rejected import around, or every later attempt fails until the app restarts.
      tilawaWebPromise = null;
      throw err;
    });
  }
  return tilawaWebPromise;
}

/**
 * Synchronously acquire AudioContext + MediaStream inside a user tap/click handler so iOS Safari
 * and Capacitor WKWebView allow live audio capture after async model initialization.
 */
export function prepareTilawaMicSync(
  webMod: typeof import('@tilawa/core/web') | null,
): PreparedMicrophone | undefined {
  if (!webMod) return undefined;
  try {
    return webMod.prepareMicrophone();
  } catch {
    return undefined;
  }
}

export async function getOrCreateTilawaEngine(options: {
  tier: TilawaTierPreference;
  onProgress?: (p: LoadProgress) => void;
  signal?: AbortSignal;
}): Promise<Tilawa> {
  if (cachedEngine && cachedTier === options.tier) {
    return cachedEngine;
  }
  if (cachedEngine && cachedTier !== options.tier) {
    await cachedEngine.dispose().catch(() => {});
    cachedEngine = null;
    cachedTier = null;
  }
  const bases = tilawaAssetBases(
    window.location.origin,
    Capacitor.isNativePlatform() || '__TAURI__' in window,
  );
  let attempt = 0;
  const engine = await withNetworkRetry(async () => {
    // Each retry switches to the other address.
    const assetBase = bases[attempt++ % bases.length];
    const webMod = await loadTilawaWebModule();
    // The ONNX runtime ships with the app, so only the model and reference come from the network.
    const { default: wasm } = await import('onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url');
    return webMod.createTilawa({
      tier: options.tier,
      assetBase,
      onProgress: options.onProgress,
      signal: options.signal,
      wasmPaths: { wasm: new URL(wasm, window.location.href).href },
    // The library types this as a string; ONNX Runtime also takes a per-file map.
    } as unknown as Parameters<typeof webMod.createTilawa>[0]);
  }, options.signal);
  cachedEngine = engine;
  cachedTier = options.tier;
  return engine;
}

export async function disposeTilawaEngine(): Promise<void> {
  if (cachedEngine) {
    const ref = cachedEngine;
    cachedEngine = null;
    cachedTier = null;
    await ref.dispose().catch(() => {});
  }
}

export type { LoadProgress, Microphone, PreparedMicrophone, Tilawa, TilawaModelInfo, TilawaSession, TrackerState, WordRef };
