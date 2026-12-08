import { QURAN_RECITER_IMAGE_CACHE, cacheMediaResponse, cachedBlob, canStoreMedia } from './mediaCache';

/**
 * Generates per-surah Quran listening artwork:
 * - When the current reciter's square 1024x1024 thumbnail loads from Cloudflare R2
 *   (or the offline Cache API copy), draws it as the card background with a bottom
 *   readability gradient, Arabic surah name, reciter name, and the lifeOS mark in the
 *   plain bottom third.
 * - Otherwise (missing, CORS-blocked, offline without cache, or slow), falls back to
 *   the generated Islamic geometric frame + Arabic calligraphic card without permanently
 *   caching the fallback render.
 */
export const LIFEOS_ARTWORK_LOGO_URL = '/brand/lifeos-mark-outline.svg';

/** Single base URL constant for Cloudflare R2 reciter thumbnails (`<key>.png`). */
export const RECITER_THUMBNAIL_BASE_URL =
  'https://pub-4ec7697d65bc4179a305600c7075c68e.r2.dev/quran/reciters/';

/** Base sheikh keys that exist under `RECITER_THUMBNAIL_BASE_URL`. */
export const RECITER_THUMBNAIL_KEYS: ReadonlySet<string> = new Set([
  'alafasy',
  'husary',
  'minshawi',
  'abdulbasit',
  'shatri',
  'ghamadi',
  'sudais',
  'shuraym',
  'muaiqly',
  'dussary',
  'qatami',
  'ajamy',
  'hudhaify',
  'rifai',
  'ayyoub',
  'jibreel',
  'basfar',
  'budair',
  'juhany',
  'ali_jaber',
  'fares',
  'tablawi',
]);

export const RECITER_IMAGE_TIMEOUT_MS = 2500;

/**
 * Maps a reciter ID (including recitation/bitrate variants such as `husary_muallim`,
 * `husary_64`, `abdulbasit_mujawwad`, `minshawi_mujawwad`, `alafasy_64`) to its base
 * sheikh thumbnail key, preserving multi-word keys like `ali_jaber`.
 */
export function resolveReciterThumbnailKey(reciterId?: string): string | null {
  if (!reciterId) return null;
  let candidate = reciterId.trim().toLowerCase();
  if (!candidate) return null;
  if (RECITER_THUMBNAIL_KEYS.has(candidate)) return candidate;

  while (candidate.includes('_')) {
    candidate = candidate.slice(0, candidate.lastIndexOf('_'));
    if (RECITER_THUMBNAIL_KEYS.has(candidate)) return candidate;
  }
  return null;
}

/** Returns the Cloudflare R2 PNG URL for a reciter ID (or null if unmapped). */
export function getReciterThumbnailUrl(reciterId?: string): string | null {
  const key = resolveReciterThumbnailKey(reciterId);
  return key ? `${RECITER_THUMBNAIL_BASE_URL}${key}.png` : null;
}

export interface SurahArtworkPalette {
  bgStart: string;
  bgEnd: string;
  accent: string;
  glow: string;
  textPrimary: string;
  textSecondary: string;
}

const PALETTES: readonly SurahArtworkPalette[] = [
  {
    bgStart: '#0a4f3c',
    bgEnd: '#03241b',
    accent: '#dfb96e',
    glow: 'rgba(16, 185, 129, 0.24)',
    textPrimary: '#fdf8ec',
    textSecondary: '#e8dcc0',
  },
  {
    bgStart: '#123354',
    bgEnd: '#071526',
    accent: '#e2c07a',
    glow: 'rgba(56, 189, 248, 0.20)',
    textPrimary: '#f9f6ee',
    textSecondary: '#dce6f2',
  },
  {
    bgStart: '#0f454a',
    bgEnd: '#061f22',
    accent: '#dfc180',
    glow: 'rgba(45, 212, 191, 0.20)',
    textPrimary: '#fdf9ef',
    textSecondary: '#d8ebe8',
  },
  {
    bgStart: '#242754',
    bgEnd: '#0e1029',
    accent: '#e4c585',
    glow: 'rgba(129, 140, 248, 0.20)',
    textPrimary: '#faf7f0',
    textSecondary: '#e0dff2',
  },
  {
    bgStart: '#3a2618',
    bgEnd: '#170e08',
    accent: '#e8c47a',
    glow: 'rgba(245, 158, 11, 0.18)',
    textPrimary: '#fdf7ea',
    textSecondary: '#ebd9be',
  },
  {
    bgStart: '#164231',
    bgEnd: '#071d15',
    accent: '#d6ba76',
    glow: 'rgba(52, 211, 153, 0.20)',
    textPrimary: '#fdf9ee',
    textSecondary: '#d9eadf',
  },
];

export function getSurahArtworkPalette(surahNumber: number): SurahArtworkPalette {
  const idx = Math.abs(Math.trunc(surahNumber) - 1) % PALETTES.length;
  return PALETTES[idx] ?? PALETTES[0];
}

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export function toArabicIndic(num: number): string {
  return String(Math.max(0, Math.trunc(num))).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}

const MAX_CACHE = 8;
const ARTWORK_FONT_TIMEOUT_MS = 1200;
const renderedCache = new Map<string, string>();
const inFlightReciterBlobs = new Map<string, Promise<Blob | null>>();
let logoPromise: Promise<HTMLImageElement | null> | null = null;

function isJsdomEnvironment(): boolean {
  return typeof navigator !== 'undefined' && /\bjsdom\b/i.test(navigator.userAgent);
}

function canUseBlobCache(): boolean {
  return (
    canStoreMedia() &&
    typeof fetch === 'function' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function' &&
    typeof URL.revokeObjectURL === 'function'
  );
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T | null> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.resolve(null);
  return new Promise<T | null>((resolve) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      resolve(null);
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        resolve(null);
      },
    );
  });
}

function loadImageElement(
  src: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined' || signal?.aborted) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      img.onload = null;
      img.onerror = null;
      resolve(result);
    };
    const onAbort = () => finish(null);
    const timer = setTimeout(() => finish(null), timeoutMs);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });

    img.crossOrigin = 'anonymous';
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

async function fetchAndCacheReciterBlob(url: string, timeoutMs: number): Promise<Blob | null> {
  const cached = await cachedBlob(QURAN_RECITER_IMAGE_CACHE, url);
  if (cached && cached.size > 0 && (!cached.type || cached.type.startsWith('image/'))) {
    return cached;
  }

  const existing = inFlightReciterBlobs.get(url);
  if (existing) return existing;

  const flight = (async (): Promise<Blob | null> => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const fetchPromise = fetch(url, {
        mode: 'cors',
        ...(controller ? { signal: controller.signal } : {}),
      });
      const timeoutPromise = new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          controller?.abort();
          resolve(null);
        }, timeoutMs);
      });

      const response = await Promise.race([fetchPromise, timeoutPromise]);
      if (!response || !response.ok) return null;

      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('text/html') || (contentType && !contentType.startsWith('image/'))) {
        return null;
      }

      const blob = await response.blob();
      if (!blob || blob.size === 0) return null;

      await cacheMediaResponse(
        QURAN_RECITER_IMAGE_CACHE,
        url,
        new Response(blob, {
          headers: { 'Content-Type': blob.type || contentType || 'image/png' },
        }),
      );
      return blob;
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
      inFlightReciterBlobs.delete(url);
    }
  })();

  inFlightReciterBlobs.set(url, flight);
  return flight;
}

export interface ResolvedReciterThumbnail {
  src: string;
  revoke: () => void;
}

/**
 * Loads only the specified reciter's thumbnail (from the offline Cache API when available,
 * otherwise over CORS with a short timeout). Returns null on failure/timeout/offline so
 * callers fall back cleanly without caching failures.
 */
export async function loadReciterThumbnailSrc(
  reciterId: string | undefined,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<ResolvedReciterThumbnail | null> {
  const { timeoutMs = RECITER_IMAGE_TIMEOUT_MS, signal } = options;
  if (isJsdomEnvironment() || signal?.aborted) return null;

  const url = getReciterThumbnailUrl(reciterId);
  if (!url) return null;

  if (canUseBlobCache()) {
    const blob = await raceWithAbort(fetchAndCacheReciterBlob(url, timeoutMs), signal);
    if (!blob || signal?.aborted) return null;
    const objectUrl = URL.createObjectURL(blob);
    return { src: objectUrl, revoke: () => URL.revokeObjectURL(objectUrl) };
  }

  const image = await loadImageElement(url, timeoutMs, signal);
  if (!image || signal?.aborted) return null;
  return { src: url, revoke: () => {} };
}

async function loadReciterImageForCanvas(
  reciterId: string | undefined,
  timeoutMs: number,
): Promise<{ image: HTMLImageElement | null; cleanup: () => void }> {
  const url = getReciterThumbnailUrl(reciterId);
  if (!url) return { image: null, cleanup: () => {} };

  if (canUseBlobCache()) {
    const blob = await fetchAndCacheReciterBlob(url, timeoutMs);
    if (!blob) return { image: null, cleanup: () => {} };
    const objectUrl = URL.createObjectURL(blob);
    const image = await loadImageElement(objectUrl, timeoutMs);
    if (!image) {
      URL.revokeObjectURL(objectUrl);
      return { image: null, cleanup: () => {} };
    }
    return { image, cleanup: () => URL.revokeObjectURL(objectUrl) };
  }

  const image = await loadImageElement(url, timeoutMs);
  return { image, cleanup: () => {} };
}

async function loadArtworkFonts(
  surahText: string,
  reciterText: string,
  size: number,
  timeoutMs = ARTWORK_FONT_TIMEOUT_MS,
): Promise<boolean> {
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
  if (!fonts || typeof fonts.load !== 'function') return false;

  const titleFont = `700 ${Math.round(size * 0.19)}px "Amiri"`;
  const reciterFont = `700 ${Math.round(size * 0.056)}px "Cairo"`;
  const hasLoaded = (faces: FontFace[] | undefined) =>
    Array.isArray(faces) && faces.some((face) => face?.status === 'loaded');

  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const loadPromise = Promise.all([
      fonts.load(titleFont, surahText),
      fonts.load(reciterFont, reciterText),
    ]).then(([titleFaces, reciterFaces]) => hasLoaded(titleFaces) && hasLoaded(reciterFaces));

    const timeoutPromise = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs);
    });

    return await Promise.race([loadPromise, timeoutPromise]);
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function loadBrandLogo(): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  if (logoPromise) return logoPromise;
  logoPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = LIFEOS_ARTWORK_LOGO_URL;
  });
  return logoPromise;
}

function drawEightPointStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  const side = radius * Math.SQRT2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeRect(-side / 2, -side / 2, side, side);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-side / 2, -side / 2, side, side);
  ctx.restore();
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontBuilder: (px: number) => string,
  startPx: number,
  minPx: number,
): void {
  let px = startPx;
  ctx.font = fontBuilder(px);
  while (px > minPx && ctx.measureText(text).width > maxWidth) {
    px -= 2;
    ctx.font = fontBuilder(px);
  }
  ctx.fillText(text, x, y, maxWidth);
}

function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  cx: number,
  brandY: number,
  s: number,
  textColor: string,
  scale = 1,
): void {
  ctx.save();
  const logoSize = Math.round(s * 0.072 * scale);
  ctx.font = `600 ${Math.round(s * 0.038 * scale)}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = textColor;
  ctx.globalAlpha = 0.86;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const word = 'lifeOS';
  const wordWidth = ctx.measureText(word).width;
  const gap = s * 0.016 * scale;
  const totalWidth = (logo ? logoSize + gap : 0) + wordWidth;
  const startX = cx - totalWidth / 2;

  if (logo) {
    ctx.drawImage(logo, startX, brandY - logoSize / 2, logoSize, logoSize);
    ctx.fillText(word, startX + logoSize + gap, brandY + s * 0.003 * scale);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(word, cx, brandY);
  }
  ctx.restore();
}

function drawReciterPhotoArtwork(
  ctx: CanvasRenderingContext2D,
  {
    surahName,
    reciterName,
    size,
    logo,
    reciterImage,
  }: {
    surahName: string;
    reciterName: string;
    size: number;
    logo: HTMLImageElement | null;
    reciterImage: HTMLImageElement;
  },
): void {
  const s = size;
  const cx = s / 2;

  // 1. Dark base + square reciter portrait filling the card
  ctx.fillStyle = '#071318';
  ctx.fillRect(0, 0, s, s);
  ctx.drawImage(reciterImage, 0, 0, s, s);

  // 2. Bottom readability gradient over the plain bottom third (leaves portrait clear above)
  const scrimTop = s * 0.48;
  const scrim = ctx.createLinearGradient(0, scrimTop, 0, s);
  scrim.addColorStop(0, 'rgba(5, 10, 14, 0)');
  scrim.addColorStop(0.32, 'rgba(5, 10, 14, 0.58)');
  scrim.addColorStop(0.62, 'rgba(5, 10, 14, 0.86)');
  scrim.addColorStop(1, 'rgba(5, 10, 14, 0.96)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, scrimTop, s, s - scrimTop);

  // 3. Subtle hairline frame
  ctx.save();
  const pad = s * 0.03;
  ctx.strokeStyle = 'rgba(223, 185, 110, 0.28)';
  ctx.lineWidth = Math.max(1, s * 0.003);
  ctx.strokeRect(pad, pad, s - pad * 2, s - pad * 2);
  ctx.restore();

  // 4. Arabic surah name in bottom third
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fdf8ec';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = s * 0.025;
  ctx.shadowOffsetY = s * 0.006;
  drawFittedText(
    ctx,
    `سورة ${surahName}`,
    cx,
    s * 0.745,
    s * 0.86,
    (px) => `700 ${px}px "Amiri", "Scheherazade New", serif`,
    Math.round(s * 0.105),
    Math.round(s * 0.06),
  );
  ctx.restore();

  // 5. Reciter name in bottom third
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8dcc0';
  drawFittedText(
    ctx,
    reciterName,
    cx,
    s * 0.84,
    s * 0.86,
    (px) => `700 ${px}px "Cairo", system-ui, sans-serif`,
    Math.round(s * 0.048),
    Math.round(s * 0.032),
  );
  ctx.restore();

  // 6. lifeOS logo + wordmark at base of bottom third
  drawBrandMark(ctx, logo, cx, s * 0.925, s, '#fdf8ec', 0.78);
}

function drawGeneratedArtwork(
  ctx: CanvasRenderingContext2D,
  {
    surahNumber,
    surahName,
    reciterName,
    size,
    logo,
  }: {
    surahNumber: number;
    surahName: string;
    reciterName: string;
    size: number;
    logo: HTMLImageElement | null;
  },
): void {
  const palette = getSurahArtworkPalette(surahNumber);
  const s = size;
  const cx = s / 2;
  const cy = s / 2;

  // 1. Deep jewel-tone gradient background
  const grad = ctx.createLinearGradient(0, 0, s, s);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // 2. Soft radial ambient glow behind the calligraphic title
  const radial = ctx.createRadialGradient(cx, cy * 0.88, s * 0.04, cx, cy * 0.88, s * 0.52);
  radial.addColorStop(0, palette.glow);
  radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, s, s);

  // 3. Subtle Islamic geometric 8-point star watermark
  ctx.save();
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = Math.max(1, s * 0.004);
  drawEightPointStar(ctx, cx, cy * 0.92, s * 0.34);
  drawEightPointStar(ctx, cx, cy * 0.92, s * 0.25);
  ctx.restore();

  // 4. Ornamental double border + corner diamonds
  const outerPad = s * 0.055;
  const innerPad = s * 0.078;
  ctx.save();
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(1.5, s * 0.004);
  ctx.strokeRect(outerPad, outerPad, s - outerPad * 2, s - outerPad * 2);
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = Math.max(1, s * 0.0025);
  ctx.strokeRect(innerPad, innerPad, s - innerPad * 2, s - innerPad * 2);

  // Corner accents
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = palette.accent;
  const d = s * 0.014;
  for (const [x, y] of [
    [outerPad, outerPad],
    [s - outerPad, outerPad],
    [outerPad, s - outerPad],
    [s - outerPad, s - outerPad],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, y - d);
    ctx.lineTo(x + d, y);
    ctx.lineTo(x, y + d);
    ctx.lineTo(x - d, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 5. Surah number medallion + "سورة" calligraphy header
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = palette.accent;
  ctx.font = `700 ${Math.round(s * 0.055)}px "Amiri", "Scheherazade New", serif`;
  ctx.fillText(`سورة · ${toArabicIndic(surahNumber)}`, cx, s * 0.25);

  // 6. Main surah name in Arabic calligraphy-style serif
  ctx.fillStyle = palette.textPrimary;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
  ctx.shadowBlur = s * 0.03;
  ctx.shadowOffsetY = s * 0.008;
  drawFittedText(
    ctx,
    surahName,
    cx,
    s * 0.44,
    s * 0.74,
    (px) => `700 ${px}px "Amiri", "Scheherazade New", serif`,
    Math.round(s * 0.19),
    Math.round(s * 0.095),
  );
  ctx.restore();

  // 7. Ornamental gold divider
  ctx.save();
  const divY = s * 0.595;
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(1, s * 0.003);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.22, divY);
  ctx.lineTo(cx - s * 0.03, divY);
  ctx.moveTo(cx + s * 0.03, divY);
  ctx.lineTo(cx + s * 0.22, divY);
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = 0.85;
  const cd = s * 0.011;
  ctx.beginPath();
  ctx.moveTo(cx, divY - cd);
  ctx.lineTo(cx + cd, divY);
  ctx.lineTo(cx, divY + cd);
  ctx.lineTo(cx - cd, divY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 8. Reciter name
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.textSecondary;
  drawFittedText(
    ctx,
    reciterName,
    cx,
    s * 0.695,
    s * 0.74,
    (px) => `700 ${px}px "Cairo", system-ui, sans-serif`,
    Math.round(s * 0.056),
    Math.round(s * 0.036),
  );
  ctx.restore();

  // 9. lifeOS brand mark from public/brand/lifeos-mark-outline.svg
  drawBrandMark(ctx, logo, cx, s * 0.84, s, palette.textPrimary, 1);
}

export interface QuranArtworkInput {
  surahNumber: number;
  surahName: string;
  reciterId?: string;
  reciterName: string;
  size?: number;
  fontTimeoutMs?: number;
  imageTimeoutMs?: number;
}

/**
 * Renders the per-surah artwork into a PNG data URL (suitable for Media Session API
 * and native lock-screen notifications). Returns null when 2D canvas is unavailable.
 */
export async function renderQuranArtworkDataUrl({
  surahNumber,
  surahName,
  reciterId,
  reciterName,
  size = 512,
  fontTimeoutMs = ARTWORK_FONT_TIMEOUT_MS,
  imageTimeoutMs = RECITER_IMAGE_TIMEOUT_MS,
}: QuranArtworkInput): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  if (isJsdomEnvironment()) return null;

  const thumbnailKey = resolveReciterThumbnailKey(reciterId);
  const key = `${surahNumber}|${surahName}|${reciterName}|${thumbnailKey ?? ''}|${size}`;
  const cached = renderedCache.get(key);
  if (cached) return cached;

  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D | null;
  try {
    canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    ctx = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!ctx) return null;

  // Load brand logo, fonts ("Amiri" + "Cairo"), and only the current reciter's thumbnail in parallel.
  const [logo, fontsLoaded, reciterAsset] = await Promise.all([
    loadBrandLogo(),
    loadArtworkFonts(`سورة ${surahName}`, reciterName || 'القارئ', size, fontTimeoutMs),
    loadReciterImageForCanvas(reciterId, imageTimeoutMs),
  ]);

  let dataUrl: string | null = null;
  let usedReciterImage = false;
  try {
    if (reciterAsset.image) {
      try {
        drawReciterPhotoArtwork(ctx, {
          surahName,
          reciterName,
          size,
          logo,
          reciterImage: reciterAsset.image,
        });
        dataUrl = canvas.toDataURL('image/png');
        usedReciterImage = true;
      } catch {
        // Canvas may have been tainted or image failed to draw; render fallback on a fresh canvas.
        const fallbackCanvas = document.createElement('canvas');
        fallbackCanvas.width = size;
        fallbackCanvas.height = size;
        const fallbackCtx = fallbackCanvas.getContext('2d');
        if (!fallbackCtx) return null;
        drawGeneratedArtwork(fallbackCtx, { surahNumber, surahName, reciterName, size, logo });
        dataUrl = fallbackCanvas.toDataURL('image/png');
      }
    } else {
      drawGeneratedArtwork(ctx, { surahNumber, surahName, reciterName, size, logo });
      dataUrl = canvas.toDataURL('image/png');
    }
  } catch {
    return null;
  } finally {
    reciterAsset.cleanup();
  }

  const expectsReciterImage = Boolean(thumbnailKey);
  if (dataUrl && fontsLoaded && (!expectsReciterImage || usedReciterImage)) {
    if (renderedCache.size >= MAX_CACHE) {
      const oldest = renderedCache.keys().next().value;
      if (oldest) renderedCache.delete(oldest);
    }
    renderedCache.set(key, dataUrl);
  }
  return dataUrl;
}

export function clearQuranArtworkCache(): void {
  renderedCache.clear();
  inFlightReciterBlobs.clear();
  logoPromise = null;
}
