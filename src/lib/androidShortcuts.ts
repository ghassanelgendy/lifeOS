/**
 * Pure parser for Android home-screen shortcut & custom-scheme deep links (`lifeos://...`).
 * Turns shortcut URLs from `android/app/src/main/res/xml/shortcuts.xml` into concrete
 * React Router destinations + optional in-app modal/action events so both cold-start and
 * warm-resume shortcut taps land on the exact tailored screen instead of falling back to `/dashboard`.
 */
export interface ShortcutAction {
  /** React Router path + search string (e.g. `/finance?quick=expense`, `/tasks?quick=add`, `/quran`). */
  to: string;
  /** Optional React Router navigation state (e.g. `{ triggerAdd: true }`). */
  state?: Record<string, unknown>;
  /** Optional window event to dispatch when the destination is already mounted (warm resume). */
  warmEvent?: { name: string; detail?: Record<string, unknown> };
  /** Optional Quran localStorage position update. */
  quranPosition?: { page?: number; surah?: number; mode?: string; tab?: string };
  /** Optional offline quick-transaction payload for `lifeos://add-transaction`. */
  addTransaction?: {
    amount: number;
    category: string;
    description: string;
    type: 'income' | 'expense';
    direction: 'In' | 'Out';
  };
}

export function parseAndroidShortcutUrl(url: string): ShortcutAction | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'lifeos:') return null;

  const host = parsed.host.toLowerCase();
  const params = parsed.searchParams;

  // Auth callbacks are handled separately by androidAuth.ts
  if (host === 'auth' || host === 'login-callback' || parsed.pathname.includes('callback')) {
    return null;
  }

  if (host === 'finance') {
    const isQuick = params.get('quick') === 'expense' || params.get('action') === 'new';
    return {
      to: isQuick ? '/finance?quick=expense' : '/finance',
      ...(isQuick
        ? {
            state: { triggerAdd: true },
            warmEvent: { name: 'app-trigger-add-finance' },
          }
        : {}),
    };
  }

  if (host === 'tasks') {
    const isQuick = params.get('quick') === 'add' || params.get('action') === 'new';
    return {
      to: isQuick ? '/tasks?quick=add' : '/tasks',
      ...(isQuick
        ? {
            state: { triggerAdd: true },
            warmEvent: { name: 'lifeos:openNewTask' },
          }
        : {}),
    };
  }

  if (host === 'braindump' || host === 'brain-dump') {
    const text = params.get('text') || params.get('q') || '';
    const qs = new URLSearchParams({ open: 'braindump' });
    if (text) qs.set('text', text);
    return {
      to: `/dashboard?${qs.toString()}`,
      warmEvent: { name: 'lifeos:openBrainDump', detail: { text, autoAnalyze: Boolean(text) } },
    };
  }

  if (host === 'quran') {
    const page = params.get('page') ? Number(params.get('page')) : undefined;
    const surah = params.get('surah') ? Number(params.get('surah')) : undefined;
    const mode = params.get('mode') || undefined;
    const tab = params.get('tab') || (mode === 'khatmah' ? 'khatmah' : undefined);
    return {
      to: '/quran',
      quranPosition: { page, surah, mode, tab },
      warmEvent: { name: 'lifeos:openQuran', detail: { page, surah, mode, tab } },
    };
  }

  if (host === 'habits') {
    const isQuick = params.get('quick') === 'add' || params.get('action') === 'new';
    return {
      to: '/habits',
      ...(isQuick
        ? { state: { triggerAdd: true }, warmEvent: { name: 'app-trigger-add-habit' } }
        : {}),
    };
  }

  if (host === 'health') {
    return { to: '/health' };
  }

  if (host === 'calendar') {
    const isQuick = params.get('quick') === 'add' || params.get('action') === 'new';
    return {
      to: '/calendar',
      ...(isQuick
        ? { state: { triggerAdd: true }, warmEvent: { name: 'app-trigger-add-calendar' } }
        : {}),
    };
  }

  if (host === 'dashboard') {
    return { to: '/dashboard' };
  }

  if (host === 'add-transaction') {
    const amountStr = params.get('amount');
    const amount = amountStr ? parseFloat(amountStr) : 0;
    const category = params.get('category') || 'other_expense';
    const description = params.get('description') || 'Shortcut Transaction';
    const type: 'income' | 'expense' = params.get('type') === 'income' ? 'income' : 'expense';
    return {
      to: '/finance',
      addTransaction: {
        amount: Number.isFinite(amount) ? amount : 0,
        category,
        description,
        type,
        direction: type === 'income' ? 'In' : 'Out',
      },
    };
  }

  return null;
}
