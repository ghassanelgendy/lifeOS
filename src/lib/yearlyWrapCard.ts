import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import type { YearlyWrapData } from '../hooks/useYearlyWrap';

export function buildYearlyWrapSummaryText(data: YearlyWrapData): string {
  const lines = [
    `lifeOS ${data.year} Yearly Wrap`,
    `Active days: ${data.overview.active_days} (longest streak: ${data.overview.longest_active_streak}d)`,
    `Tasks: ${data.tasks.completed_total} completed (${data.tasks.adherence_pct}% on-time)`,
    `Habits: ${data.habits.total_checkins} check-ins (${data.habits.avg_adherence_pct}% adherence)`,
    `Prayers: ${data.prayers.total_prayed} prayed (${data.prayers.on_time_pct}% on time, ${data.prayers.perfect_days} 5/5 days)`,
    `Workouts: ${data.workouts.workout_days} sessions (${data.workouts.total_volume_kg.toLocaleString()} kg total volume)`,
    `Quran: ${data.quran.wird_days} wird days (${data.quran.ayahs_memorized_in_year} ayahs memorized/reviewed)`,
  ];
  return lines.join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function renderYearlyWrapPng(data: YearlyWrapData): Promise<{ blob: Blob; dataUrl: string } | null> {
  if (typeof document === 'undefined') return null;
  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D | null;
  try {
    canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    ctx = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!ctx) return null;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#09090b');
  bg.addColorStop(0.5, '#0f172a');
  bg.addColorStop(1, '#111827');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);

  // Subtle ambient glow circles
  const glow1 = ctx.createRadialGradient(220, 260, 10, 220, 260, 420);
  glow1.addColorStop(0, 'rgba(59, 130, 246, 0.28)');
  glow1.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, 1080, 900);

  const glow2 = ctx.createRadialGradient(860, 1520, 10, 860, 1520, 460);
  glow2.addColorStop(0, 'rgba(16, 185, 129, 0.24)');
  glow2.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 950, 1080, 970);

  // Header
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 30px system-ui, -apple-system, sans-serif';
  ctx.fillText('lifeOS · ANNUAL REVIEW', 84, 132);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 108px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${data.year} Wrap`, 84, 248);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${data.overview.active_days} active days · ${data.overview.longest_active_streak}-day best streak`,
    84,
    314,
  );

  // 5 Domain Cards
  const cards: {
    label: string;
    accent: string;
    primary: string;
    secondary: string;
  }[] = [
    {
      label: 'TASKS',
      accent: '#3b82f6',
      primary: `${data.tasks.completed_total.toLocaleString()} tasks done`,
      secondary: `${data.tasks.adherence_pct}% on-time · ${Math.round(data.tasks.focus_minutes / 60)}h focused`,
    },
    {
      label: 'HABITS',
      accent: '#f59e0b',
      primary: `${data.habits.total_checkins.toLocaleString()} check-ins`,
      secondary: data.habits.best_habit
        ? `Top: ${data.habits.best_habit.title} (${data.habits.best_habit.completions}×)`
        : `${data.habits.avg_adherence_pct}% avg adherence · ${data.habits.perfect_days} perfect days`,
    },
    {
      label: 'PRAYERS',
      accent: '#10b981',
      primary: `${data.prayers.total_prayed.toLocaleString()} prayers logged`,
      secondary: `${data.prayers.on_time_pct}% on time · ${data.prayers.perfect_days} 5/5 days · Fajr streak ${data.prayers.longest_fajr_streak}d`,
    },
    {
      label: 'WORKOUTS',
      accent: '#f43f5e',
      primary: `${data.workouts.workout_days} gym days · ${data.workouts.total_volume_kg.toLocaleString()} kg`,
      secondary: data.workouts.heaviest_lift
        ? `PR: ${data.workouts.heaviest_lift.exercise_name} (${data.workouts.heaviest_lift.weight_kg} kg)`
        : `${data.workouts.total_sets.toLocaleString()} total sets`,
    },
    {
      label: 'QURAN',
      accent: '#8b5cf6',
      primary: `${data.quran.wird_days} wird days · ${data.quran.ayahs_memorized_in_year} ayahs`,
      secondary: `${data.quran.surahs_touched} surahs touched · ${data.quran.longest_wird_streak}d best streak`,
    },
  ];

  let y = 390;
  const cardH = 248;
  const gap = 28;
  for (const card of cards) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    drawRoundedRect(ctx, 84, y, 912, cardH, 32);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accent pill bar
    ctx.fillStyle = card.accent;
    drawRoundedRect(ctx, 118, y + 42, 10, cardH - 84, 5);
    ctx.fill();

    ctx.fillStyle = card.accent;
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(card.label, 158, y + 72);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 46px system-ui, -apple-system, sans-serif';
    ctx.fillText(card.primary.slice(0, 38), 158, y + 142);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(card.secondary.slice(0, 52), 158, y + 202);

    y += cardH + gap;
  }

  // Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '500 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('Generated by lifeOS', 84, 1825);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return null;
  return { blob, dataUrl };
}

export async function downloadYearlyWrapPng(data: YearlyWrapData): Promise<boolean> {
  const rendered = await renderYearlyWrapPng(data);
  if (!rendered) return false;
  const url = URL.createObjectURL(rendered.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lifeos-wrap-${data.year}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function shareYearlyWrap(data: YearlyWrapData): Promise<'shared' | 'copied' | 'downloaded'> {
  const text = buildYearlyWrapSummaryText(data);
  const title = `lifeOS ${data.year} Yearly Wrap`;

  if (Capacitor.isNativePlatform()) {
    await Share.share({ title, text, dialogTitle: title });
    return 'shared';
  }

  const rendered = await renderYearlyWrapPng(data);
  if (typeof navigator !== 'undefined' && navigator.share) {
    if (rendered) {
      const file = new File([rendered.blob], `lifeos-wrap-${data.year}.png`, { type: 'image/png' });
      const canFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
      if (canFiles) {
        await navigator.share({ title, text, files: [file] });
        return 'shared';
      }
    }
    await navigator.share({ title, text });
    return 'shared';
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    if (rendered) {
      const url = URL.createObjectURL(rendered.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lifeos-wrap-${data.year}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return 'copied';
  }

  await downloadYearlyWrapPng(data);
  return 'downloaded';
}
