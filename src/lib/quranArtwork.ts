/**
 * Generates per-surah Quran listening artwork (no photos of people):
 * Islamic geometric frame, Arabic calligraphy-style surah title, reciter name,
 * and the lifeOS mark loaded from `public/brand/lifeos-mark-outline.svg`.
 */
export const LIFEOS_ARTWORK_LOGO_URL = '/brand/lifeos-mark-outline.svg';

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
let logoPromise: Promise<HTMLImageElement | null> | null = null;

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

export interface QuranArtworkInput {
  surahNumber: number;
  surahName: string;
  reciterName: string;
  size?: number;
  fontTimeoutMs?: number;
}

/**
 * Renders the per-surah artwork into a PNG data URL (suitable for Media Session API
 * and native lock-screen notifications). Returns null when 2D canvas is unavailable.
 */
export async function renderQuranArtworkDataUrl({
  surahNumber,
  surahName,
  reciterName,
  size = 512,
  fontTimeoutMs = ARTWORK_FONT_TIMEOUT_MS,
}: QuranArtworkInput): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  if (typeof navigator !== 'undefined' && /\bjsdom\b/i.test(navigator.userAgent)) return null;

  const key = `${surahNumber}|${surahName}|${reciterName}|${size}`;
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

  // Explicitly load the fonts actually drawn ("Amiri" + "Cairo") with a timeout; never block offline.
  const [logo, fontsLoaded] = await Promise.all([
    loadBrandLogo(),
    loadArtworkFonts(`سورة ${surahName}`, reciterName || 'القارئ', size, fontTimeoutMs),
  ]);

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
  ctx.save();
  const brandY = s * 0.84;
  const logoSize = Math.round(s * 0.072);
  ctx.font = `600 ${Math.round(s * 0.038)}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = palette.textPrimary;
  ctx.globalAlpha = 0.82;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const word = 'lifeOS';
  const wordWidth = ctx.measureText(word).width;
  const gap = s * 0.016;
  const totalWidth = (logo ? logoSize + gap : 0) + wordWidth;
  const startX = cx - totalWidth / 2;

  if (logo) {
    ctx.drawImage(logo, startX, brandY - logoSize / 2, logoSize, logoSize);
    ctx.fillText(word, startX + logoSize + gap, brandY + s * 0.003);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(word, cx, brandY);
  }
  ctx.restore();

  try {
    const dataUrl = canvas.toDataURL('image/png');
    if (fontsLoaded) {
      if (renderedCache.size >= MAX_CACHE) {
        const oldest = renderedCache.keys().next().value;
        if (oldest) renderedCache.delete(oldest);
      }
      renderedCache.set(key, dataUrl);
    }
    return dataUrl;
  } catch {
    return null;
  }
}

export function clearQuranArtworkCache(): void {
  renderedCache.clear();
}
