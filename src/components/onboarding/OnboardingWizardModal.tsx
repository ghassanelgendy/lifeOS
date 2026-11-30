import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BookOpen,
  Bot,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Leaf,
  ListChecks,
  Loader2,
  MapPin,
  Monitor,
  Moon,
  NotebookPen,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Flame,
  Smartphone,
  Sun,
  Sunrise,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  BackButton,
  Chip,
  ChoiceTile,
  OnboardingShell,
  PrimaryButton,
  ScreenHeading,
  SecondaryButton,
  Segmented,
  Stack,
  WordReveal,
} from './onboardingUi';
import { DeviceSyncHub } from '../integrations/DeviceSyncHub';
import { UserBlobatar } from '../ui/UserBlobatar';
import { useAuth } from '../../hooks/useAuth';
import { useCreateTask } from '../../hooks/useTasks';
import { usePrayerTimes } from '../../hooks/usePrayerTimes';
import { searchCities, reverseGeocodeLabel, type GeocodeHit } from '../../lib/prayerGeocoding';
import { supabase } from '../../lib/supabase';
import { seedDefaultTags, seedStarterHabits } from '../../db/seed';
import {
  ACCENT_THEMES,
  ACCENT_THEME_LABELS,
  DEFAULT_DESKTOP_NAV,
  useUIStore,
  type AccentTheme,
} from '../../stores/useUIStore';
import { NAV_ITEMS } from '../navItems';
import {
  DEFAULT_ONBOARDING_ANSWERS,
  FOCUS_AREA_OPTIONS,
  INTENTION_CHIP_OPTIONS,
  PRAYER_BACKLOG_OPTIONS,
  WORKFLOW_STYLE_OPTIONS,
  buildRecommendedSetup,
  generateSmartOnboardingSetup,
  type OnboardingAnswers,
  type OnboardingFocusArea,
  type RecommendedSetup,
} from '../../lib/onboardingRecommendations';
import { cn, getDisplayName } from '../../lib/utils';
import { useBackLayer } from '../../lib/backStack';
import { LANGUAGE_OPTIONS, useI18n } from '../../lib/i18n';
import {
  estimateQadaaTotal,
  getOnboardingCopy,
  type FourMadhab,
  type OnboardingGender,
} from '../../lib/i18n/onboardingCopy';

type Screen =
  | 'welcome'
  | 'focus'
  | 'prayer'
  | 'style'
  | 'intent'
  | 'setup'
  | 'summary'
  | 'modules'
  | 'habits'
  | 'location'
  | 'finish';

const FOCUS_ICONS: Record<OnboardingFocusArea, ReactNode> = {
  salah_anchor: <Moon className="size-5" />,
  quran_azkar: <BookOpen className="size-5" />,
  jannah_detox: <ShieldCheck className="size-5" />,
  life_insights: <Activity className="size-5" />,
  tasks_focus: <ListChecks className="size-5" />,
  finance_rizq: <Wallet className="size-5" />,
  notes_brain: <NotebookPen className="size-5" />,
};

const STYLE_ICONS: Record<string, ReactNode> = {
  prayer_anchored: <Sunrise className="size-5" />,
  time_blocked: <CalendarClock className="size-5" />,
  capture_first: <Zap className="size-5" />,
  minimal_calm: <Leaf className="size-5" />,
};

const ACCENT_HEX: Record<string, string> = {
  zinc: '#52525b',
  blue: '#3b82f6',
  green: '#10b981',
  violet: '#8b5cf6',
  rose: '#f43f5e',
  amber: '#f59e0b',
};

const DEFAULT_CAIRO_LABEL = 'Cairo, Egypt';

export function OnboardingWizardModal() {
  const { user } = useAuth();
  const { lang, setLang, isRtl, translateText } = useI18n();
  const copy = useMemo(() => getOnboardingCopy(lang), [lang]);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createTask = useCreateTask();
  const { times: prayerTimes } = usePrayerTimes();

  const hasCompletedOnboarding = useUIStore((s) => s.hasCompletedOnboarding);
  const isRemoteUiSettingsReady = useUIStore((s) => s.isRemoteUiSettingsReady);
  const theme = useUIStore((s) => s.theme);
  const accentTheme = useUIStore((s) => s.accentTheme);
  const prayerLocationLabel = useUIStore((s) => s.prayerLocationLabel);
  const setTheme = useUIStore((s) => s.setTheme);
  const setAccentTheme = useUIStore((s) => s.setAccentTheme);
  const setPrayerLocation = useUIStore((s) => s.setPrayerLocation);
  const setPrayerLocationMode = useUIStore((s) => s.setPrayerLocationMode);

  const isOpen = Boolean(user && isRemoteUiSettingsReady && !hasCompletedOnboarding);

  const [screen, setScreen] = useState<Screen>('welcome');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<OnboardingAnswers>(DEFAULT_ONBOARDING_ANSWERS);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  const [recommendation, setRecommendation] = useState<RecommendedSetup>(() =>
    buildRecommendedSetup(DEFAULT_ONBOARDING_ANSWERS)
  );

  // Editable Step 2 state initialized from recommendation
  const [displayName, setDisplayName] = useState(() => getDisplayName(user, ''));
  const [editableNavVisible, setEditableNavVisible] = useState<Record<string, boolean>>({});
  const [selectedHabitKeys, setSelectedHabitKeys] = useState<Record<string, boolean>>({});
  const [selectedTaskKeys, setSelectedTaskKeys] = useState<Record<string, boolean>>({});

  // Step 3 state: prayer city + optional custom task
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<GeocodeHit[]>([]);
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locationCustomized, setLocationCustomized] = useState(false);
  const [customFirstTask, setCustomFirstTask] = useState('');
  const [showSyncHub, setShowSyncHub] = useState(false);

  // Qadaa onboarding details (age, gender, madhhab, daily capacity alongside the 5 daily prayers)
  const [qadaaGender, setQadaaGender] = useState<OnboardingGender>('male');
  const [qadaaAge, setQadaaAge] = useState<number>(22);
  const [qadaaTakleefAge, setQadaaTakleefAge] = useState<number>(15);
  const [qadaaYearsMissed, setQadaaYearsMissed] = useState<number>(3);
  const [qadaaMadhab, setQadaaMadhab] = useState<FourMadhab>('shafii');
  const [qadaaDailyTarget, setQadaaDailyTarget] = useState<number>(5);
  const [showMadhabCompare, setShowMadhabCompare] = useState(false);

  const qadaaEstimate = useMemo(
    () =>
      estimateQadaaTotal({
        yearsMissed: qadaaYearsMissed,
        gender: qadaaGender,
        madhab: qadaaMadhab,
        dailyQadaa: qadaaDailyTarget,
      }),
    [qadaaYearsMissed, qadaaGender, qadaaMadhab, qadaaDailyTarget],
  );

  const generationAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDisplayName(getDisplayName(user, ''));
    }
  }, [isOpen, user]);

  useEffect(() => {
    return () => {
      generationAbortRef.current?.abort();
    };
  }, []);

  // Debounced city search
  useEffect(() => {
    const q = cityQuery.trim();
    if (q.length < 2) {
      setCityResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingCity(true);
      try {
        const hits = await searchCities(q);
        if (!cancelled) setCityResults(hits.slice(0, 6));
      } catch {
        if (!cancelled) setCityResults([]);
      } finally {
        if (!cancelled) setIsSearchingCity(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cityQuery]);

  const applyRecommendationToLocalDraft = (rec: RecommendedSetup) => {
    setRecommendation(rec);
    setEditableNavVisible({ ...rec.desktopNavVisible });
    setSelectedHabitKeys(
      rec.starterHabits.reduce((acc, h) => {
        acc[h.key] = h.selectedByDefault;
        return acc;
      }, {} as Record<string, boolean>)
    );
    setSelectedTaskKeys(
      rec.starterTasks.reduce((acc, t) => {
        acc[t.key] = t.selectedByDefault;
        return acc;
      }, {} as Record<string, boolean>)
    );
    setAccentTheme(rec.suggestedAccentTheme);
  };

  const toggleFocusArea = (id: OnboardingFocusArea) => {
    setAnswers((prev) => {
      const exists = prev.focusAreas.includes(id);
      const next = exists
        ? prev.focusAreas.filter((f) => f !== id)
        : [...prev.focusAreas, id];
      return {
        ...prev,
        focusAreas: next.length > 0 ? next : [id],
      };
    });
  };

  const toggleIntentionChip = (chip: string) => {
    setAnswers((prev) => {
      const exists = prev.intentionChips.includes(chip);
      return {
        ...prev,
        intentionChips: exists
          ? prev.intentionChips.filter((c) => c !== chip)
          : [...prev.intentionChips, chip],
      };
    });
  };

  const goTo = (next: Screen, dir: 1 | -1) => {
    setDirection(dir);
    setScreen(next);
  };

  const handleGenerateSetup = async (forceInstant = false) => {
    generationAbortRef.current?.abort();
    if (forceInstant) {
      setIsGenerating(false);
      applyRecommendationToLocalDraft(buildRecommendedSetup(answers));
      goTo('summary', 1);
      return;
    }

    const controller = new AbortController();
    generationAbortRef.current = controller;
    setIsGenerating(true);

    try {
      const rec = await generateSmartOnboardingSetup(answers, {
        timeoutMs: 3500,
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        applyRecommendationToLocalDraft(rec);
        goTo('summary', 1);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsGenerating(false);
      }
    }
  };

  const applyDetectedLocation = async (lat: number, lng: number, knownLabel?: string) => {
    const label = knownLabel || (await reverseGeocodeLabel(lat, lng));
    setPrayerLocationMode('device');
    setPrayerLocation(lat, lng, label);
    setLocationCustomized(true);
    setGpsError(null);
  };

  /** Approximate location from IP, used when the browser cannot provide GPS. */
  const detectByIp = async (): Promise<boolean> => {
    try {
      const res = await fetch('https://ipwho.is/');
      const data = (await res.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        country?: string;
      };
      if (!data.success || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) return false;
      const label = [data.city, data.country].filter(Boolean).join(', ') || undefined;
      await applyDetectedLocation(data.latitude as number, data.longitude as number, label);
      return true;
    } catch {
      return false;
    }
  };

  const handleDetectGps = () => {
    setGpsError(null);
    setIsDetectingGps(true);
    const fallback = async (message: string) => {
      const ok = await detectByIp();
      if (!ok) setGpsError(message);
      setIsDetectingGps(false);
    };
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      void fallback('Location services are unavailable here. Search for your city instead.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await applyDetectedLocation(pos.coords.latitude, pos.coords.longitude);
        } finally {
          setIsDetectingGps(false);
        }
      },
      (err) => {
        void fallback(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Allow it in your browser, or search for your city.'
            : 'Could not detect your location. Search for your city instead.'
        );
      },
      { timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  };

  const handleSelectCity = (hit: GeocodeHit) => {
    setPrayerLocationMode('city');
    setPrayerLocation(hit.lat, hit.lng, hit.label);
    setCityQuery('');
    setCityResults([]);
    setLocationCustomized(true);
    setGpsError(null);
  };

  const handleSkipSetup = () => {
    generationAbortRef.current?.abort();
    const store = useUIStore.getState();
    store.setOnboardingProfile({
      focusAreas: answers.focusAreas,
      workflowStyle: answers.workflowStyle,
      tailoredChecklistKeys: recommendation.tailoredChecklistKeys,
      profileLabel: 'Skipped Setup',
      source: 'deterministic',
    });
    store.setOnboardingCompleted(true);
  };

  const finalizeAndEnter = async (startTourAfter: boolean) => {
    setIsApplying(true);
    try {
      const store = useUIStore.getState();
      const todayStr = new Date().toLocaleDateString('en-CA');

      // 1. Apply personalized store preferences
      const finalNavVisible = {
        ...recommendation.desktopNavVisible,
        ...editableNavVisible,
        '/dashboard': true,
        '/habits': true,
      };
      store.setDesktopNavVisible(finalNavVisible);
      store.setMobileNavItems(recommendation.mobileNavItems);
      store.setPinnedNavItems(recommendation.pinnedNavItems);
      store.setPageWidgetOrder('dashboard', recommendation.dashboardWidgetOrder);
      store.setPageWidgetVisible('dashboard', recommendation.dashboardWidgetVisible);
      store.setDefaultTab(recommendation.defaultTab);
      store.setTasksUseModalForCreate(recommendation.tasksUseModalForCreate);
      store.setHabitsPrayerDefaultExpanded(recommendation.habitsPrayerDefaultExpanded);
      store.setReportTasksTarget(recommendation.targets.tasks);
      store.setReportSleepTarget(recommendation.targets.sleep);
      store.setReportScreenTarget(recommendation.targets.screen);
      store.setAiEnabled(answers.context.wantAI);

      store.setOnboardingProfile({
        focusAreas: answers.focusAreas,
        workflowStyle: answers.workflowStyle,
        tailoredChecklistKeys: recommendation.tailoredChecklistKeys,
        profileLabel: recommendation.profileLabel,
        source: recommendation.source,
      });

      if (locationCustomized || prayerLocationLabel !== DEFAULT_CAIRO_LABEL) {
        store.markOnboardingStepDone('customized_location', true);
      }

      // 2. Update display name if user customized it
      const trimmedName = displayName.trim();
      const currentName = getDisplayName(user, '');
      const isOfflineUser = user?.app_metadata?.provider === 'offline';
      if (trimmedName && trimmedName !== currentName && !isOfflineUser && navigator.onLine) {
        void supabase.auth.updateUser({ data: { name: trimmedName } }).catch(() => {});
      }

      // 3. Seed default tags + approved starter habits (if online and authenticated)
      if (user?.id && !isOfflineUser && navigator.onLine) {
        await seedDefaultTags(user.id).catch(() => {});
        const approvedHabits = recommendation.starterHabits.filter((h) => selectedHabitKeys[h.key]);
        if (approvedHabits.length > 0) {
          await seedStarterHabits(user.id, approvedHabits).catch(() => {});
          void queryClient.invalidateQueries({ queryKey: ['habits'] });
        }
      }

      // 3b. Qadaa: save the user's configured backlog (recent or multi-year with madhhab/age/gender/daily rate).
      if (
        (recommendation.qadaaPlan === 'recent' || recommendation.qadaaPlan === 'years') &&
        user?.id &&
        !isOfflineUser &&
        navigator.onLine
      ) {
        const isYears = recommendation.qadaaPlan === 'years';
        const perPrayer = isYears ? qadaaEstimate.targetPerPrayer : 0;
        const includeWitr = isYears ? qadaaEstimate.includesWitr : qadaaMadhab === 'hanafi';
        await supabase
          .from('qadaa_settings')
          .upsert(
            {
              user_id: user.id,
              madhab: qadaaMadhab,
              calculation_basis: 'actual_age',
              birth_date: null,
              takleef_age: qadaaTakleefAge,
              current_age: qadaaAge,
              is_lunar_calendar: true,
              include_witr: includeWitr,
              target_fajr: perPrayer,
              target_dhuhr: perPrayer,
              target_asr: perPrayer,
              target_maghrib: perPrayer,
              target_isha: perPrayer,
              target_witr: includeWitr ? perPrayer : 0,
              daily_target_prayers: Math.max(1, qadaaDailyTarget),
              is_active: true,
            },
            { onConflict: 'user_id' }
          )
          .then(() => undefined, () => undefined);
      }

      // 4. Create approved starter tasks + optional custom first task
      const approvedTasks = recommendation.starterTasks.filter((t) => selectedTaskKeys[t.key]);
      for (const task of approvedTasks) {
        await createTask.mutateAsync({
          title: task.title,
          is_completed: false,
          priority: task.priority,
          due_date: todayStr,
          tag_ids: [],
          recurrence: 'none',
          ...(task.due_time ? { due_time: task.due_time } : {}),
        }).catch(() => {});
      }

      const customTrimmed = customFirstTask.trim();
      if (customTrimmed) {
        await createTask.mutateAsync({
          title: customTrimmed,
          is_completed: false,
          priority: 'high',
          due_date: todayStr,
          tag_ids: [],
          recurrence: 'none',
        }).catch(() => {});
      }

      store.setOnboardingCompleted(true);

      if (startTourAfter) {
        navigate('/dashboard');
        setTimeout(() => {
          useUIStore.getState().restartTour();
        }, 250);
      }
    } finally {
      setIsApplying(false);
    }
  };

  const navLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of NAV_ITEMS) {
      map.set(item.href, item.label);
    }
    return map;
  }, []);


  const wantsPrayerQuestion = answers.focusAreas.includes('salah_anchor');
  const screens = useMemo<Screen[]>(
    () => [
      'welcome',
      'focus',
      ...(wantsPrayerQuestion ? (['prayer'] as Screen[]) : []),
      'style',
      'intent',
      'setup',
      'summary',
      'modules',
      'habits',
      'location',
      'finish',
    ],
    [wantsPrayerQuestion]
  );

  // Android system back: previous step. On the first step it leaves the app (setup stays open).
  useBackLayer(
    isOpen,
    screens.indexOf(screen) > 0
      ? () => {
          if (!isApplying) goTo(screens[screens.indexOf(screen) - 1], -1);
        }
      : null,
  );

  if (!isOpen) return null;

  const screenIndex = Math.max(0, screens.indexOf(screen));
  const progress = screenIndex / (screens.length - 1);
  const groupLabel =
    screenIndex <= screens.indexOf('setup')
      ? copy.groups.about
      : screen === 'location' || screen === 'finish'
        ? copy.groups.finish
        : copy.groups.setup;
  const selectedHabitCount = recommendation.starterHabits.filter((h) => selectedHabitKeys[h.key]).length;
  const userIdentifier = user?.email || user?.id || 'lifeos-user';

  const goNext = () => {
    if (screen === 'setup') {
      void handleGenerateSetup(false);
      return;
    }
    goTo(screens[Math.min(screenIndex + 1, screens.length - 1)], 1);
  };
  const goBack = () => goTo(screens[Math.max(screenIndex - 1, 0)], -1);

  const nextLabel: Record<Screen, string> = {
    welcome: copy.next.welcome,
    focus: copy.next.focus,
    prayer: copy.next.prayer,
    style: copy.next.style,
    intent: copy.next.intent,
    setup: copy.next.setup,
    summary: copy.next.summary,
    modules: copy.next.modules,
    habits: copy.next.habits,
    location: copy.next.location,
    finish: copy.next.finish,
  };

  const primaryActionGroup = (
    <div className="flex items-center gap-3">
      {screen === 'setup' && isGenerating && (
        <button
          type="button"
          onClick={() => void handleGenerateSetup(true)}
          className="text-sm font-medium text-ink-2 underline underline-offset-4 hover:text-ink"
        >
          {copy.next.skipWait}
        </button>
      )}
      <PrimaryButton onClick={goNext} loading={screen === 'setup' && isGenerating}>
        {screen === 'setup' && isGenerating ? copy.next.building : nextLabel[screen]}
      </PrimaryButton>
    </div>
  );

  const finishActionGroup = (
    <div className="flex items-center gap-2">
      <SecondaryButton onClick={() => void finalizeAndEnter(true)} disabled={isApplying}>
        {copy.next.tour}
      </SecondaryButton>
      <PrimaryButton onClick={() => void finalizeAndEnter(false)} loading={isApplying}>
        {copy.next.finish}
      </PrimaryButton>
    </div>
  );

  const backButtonNode = <BackButton onClick={goBack} label={copy.back} />;

  // In RTL (Arabic / Egyptian Arabic), place Next/Continue on the right (start) and Back on the left (end).
  const footer =
    screen === 'welcome' ? (
      isRtl ? (
        <>
          <PrimaryButton onClick={goNext}>{nextLabel.welcome}</PrimaryButton>
          <span className="text-sm text-ink-3">{copy.takesAMinute}</span>
        </>
      ) : (
        <>
          <span className="text-sm text-ink-3">{copy.takesAMinute}</span>
          <PrimaryButton onClick={goNext}>{nextLabel.welcome}</PrimaryButton>
        </>
      )
    ) : screen === 'finish' ? (
      isRtl ? (
        <>
          {finishActionGroup}
          {backButtonNode}
        </>
      ) : (
        <>
          {backButtonNode}
          {finishActionGroup}
        </>
      )
    ) : isRtl ? (
      <>
        {primaryActionGroup}
        {backButtonNode}
      </>
    ) : (
      <>
        {backButtonNode}
        {primaryActionGroup}
      </>
    );

  const toggleContext = (key: 'hasDesktop' | 'hasIOS' | 'wantAI') =>
    setAnswers((p) => ({ ...p, context: { ...p.context, [key]: !p.context[key] } }));

  const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.045 } } };
  const selectedMadhabInfo = copy.prayer.madhabs[qadaaMadhab];

  return (
    <OnboardingShell
      screenKey={screen}
      direction={isRtl ? ((direction * -1) as 1 | -1) : direction}
      progress={progress}
      groupLabel={groupLabel}
      skipLabel={copy.skipSetup}
      onSkip={handleSkipSetup}
      footer={footer}
    >
      {screen === 'welcome' && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="flex items-center gap-3"
            >
              <UserBlobatar identifier={userIdentifier} size={52} className="shrink-0 ring-1 ring-border" />
              <p className="text-base text-ink-2">{copy.welcome.greeting}</p>
            </motion.div>
            <div className="flex items-center gap-1 rounded-full bg-sunken p-1" role="radiogroup" aria-label="Language">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-no-translate
                    onClick={() => setLang(opt.code)}
                    className={cn(
                      'min-h-9 rounded-full px-3 text-xs font-semibold transition-colors',
                      active ? 'bg-primary text-primary-foreground' : 'text-ink-2 hover:text-ink',
                    )}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
          <WordReveal
            text={copy.welcome.headline}
            className="max-w-[16ch] text-balance text-4xl font-semibold leading-[1.15] tracking-tight sm:text-6xl"
          />
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.4 }}
            className="max-w-prose text-lg text-ink-2"
          >
            {copy.welcome.subtitle}
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75, duration: 0.4 }}
            className="max-w-sm"
          >
            <label htmlFor="onboarding-display-name" className="mb-1.5 block text-sm font-medium text-ink-2">
              {copy.welcome.nameLabel}
            </label>
            <input
              id="onboarding-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={copy.welcome.namePlaceholder}
              onKeyDown={(e) => e.key === 'Enter' && goNext()}
              className="h-12 w-full rounded-2xl border border-separator bg-raised px-4 text-base text-ink placeholder:text-ink-3 transition-shadow focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </motion.div>
        </div>
      )}

      {screen === 'focus' && (
        <>
          <ScreenHeading
            title={copy.focus.title}
            hint={copy.focus.hint}
          />
          <Stack className="sm:grid sm:grid-cols-2">
            {FOCUS_AREA_OPTIONS.map((opt, i) => {
              const loc = copy.focus.options[opt.id];
              return (
                <ChoiceTile
                  key={opt.id}
                  index={i}
                  selected={answers.focusAreas.includes(opt.id)}
                  onClick={() => toggleFocusArea(opt.id)}
                  icon={FOCUS_ICONS[opt.id]}
                  title={loc.title}
                  subtitle={loc.subtitle}
                />
              );
            })}
          </Stack>
        </>
      )}

      {screen === 'prayer' && (
        <>
          <ScreenHeading
            title={copy.prayer.title}
            hint={copy.prayer.hint}
          />
          <Stack>
            {PRAYER_BACKLOG_OPTIONS.map((opt, i) => {
              const loc = copy.prayer.options[opt.id];
              return (
                <ChoiceTile
                  key={opt.id}
                  index={i}
                  kind="radio"
                  selected={(answers.prayerBacklog ?? 'none') === opt.id}
                  onClick={() => setAnswers((p) => ({ ...p, prayerBacklog: opt.id }))}
                  title={loc.title}
                  subtitle={loc.subtitle}
                />
              );
            })}
          </Stack>

          {(answers.prayerBacklog === 'years' || answers.prayerBacklog === 'recent') && (
            <div className="mt-6 flex flex-col gap-5 rounded-2xl border border-separator bg-raised/60 p-5">
              <div className="flex flex-col gap-1">
                <p className="text-base font-semibold text-ink">{copy.prayer.detailsHeading}</p>
              </div>

              {/* Gender */}
              <div className="flex flex-col gap-2">
                <Segmented<OnboardingGender>
                  label={copy.prayer.genderLabel}
                  value={qadaaGender}
                  onChange={(g) => {
                    setQadaaGender(g);
                    const info = copy.prayer.madhabs[qadaaMadhab];
                    const nextTakleef = g === 'female' ? info.defaultTakleefFemale : info.defaultTakleefMale;
                    setQadaaTakleefAge(nextTakleef);
                  }}
                  options={[
                    { value: 'male', label: copy.prayer.male },
                    { value: 'female', label: copy.prayer.female },
                  ]}
                />
                {qadaaGender === 'female' && (
                  <p className="text-xs text-ink-3">{copy.prayer.femaleNote}</p>
                )}
              </div>

              {/* Age + Takleef Age + Years missed (for multi-year backlog) */}
              {answers.prayerBacklog === 'years' && (
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="qadaa-age" className="mb-1 block text-xs font-medium text-ink-2">
                      {copy.prayer.ageLabel}
                    </label>
                    <input
                      id="qadaa-age"
                      type="number"
                      min={10}
                      max={100}
                      value={qadaaAge}
                      onChange={(e) => {
                        const v = Math.max(10, Math.min(100, Number(e.target.value) || 10));
                        setQadaaAge(v);
                        setQadaaYearsMissed(Math.max(0, v - qadaaTakleefAge));
                      }}
                      className="h-11 w-full rounded-2xl border border-separator bg-background px-3 text-base font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>
                  <div>
                    <label htmlFor="qadaa-takleef" className="mb-1 block text-xs font-medium text-ink-2">
                      {copy.prayer.takleefLabel}
                    </label>
                    <input
                      id="qadaa-takleef"
                      type="number"
                      min={qadaaGender === 'female' ? selectedMadhabInfo.minTakleefFemale : selectedMadhabInfo.minTakleefMale}
                      max={20}
                      value={qadaaTakleefAge}
                      onChange={(e) => {
                        const minT = qadaaGender === 'female' ? selectedMadhabInfo.minTakleefFemale : selectedMadhabInfo.minTakleefMale;
                        const v = Math.max(minT, Math.min(20, Number(e.target.value) || minT));
                        setQadaaTakleefAge(v);
                        setQadaaYearsMissed(Math.max(0, qadaaAge - v));
                      }}
                      className="h-11 w-full rounded-2xl border border-separator bg-background px-3 text-base font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>
                  <div>
                    <label htmlFor="qadaa-years" className="mb-1 block text-xs font-medium text-ink-2">
                      {copy.prayer.yearsMissedLabel}
                    </label>
                    <input
                      id="qadaa-years"
                      type="number"
                      min={0}
                      max={80}
                      step={0.5}
                      value={qadaaYearsMissed}
                      onChange={(e) => setQadaaYearsMissed(Math.max(0, Math.min(80, Number(e.target.value) || 0)))}
                      className="h-11 w-full rounded-2xl border border-separator bg-background px-3 text-base font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>
                </div>
              )}

              {/* Madhhab selector + differences */}
              <div className="flex flex-col gap-2.5">
                <div>
                  <p className="text-sm font-medium text-ink">{copy.prayer.madhabLabel}</p>
                  <p className="text-xs text-ink-3">{copy.prayer.madhabHint}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['shafii', 'hanbali', 'hanafi', 'maliki'] as FourMadhab[]).map((m) => (
                    <Chip
                      key={m}
                      selected={qadaaMadhab === m}
                      onClick={() => {
                        setQadaaMadhab(m);
                        const nextInfo = copy.prayer.madhabs[m];
                        const minT = qadaaGender === 'female' ? nextInfo.minTakleefFemale : nextInfo.minTakleefMale;
                        if (qadaaTakleefAge < minT) setQadaaTakleefAge(minT);
                      }}
                    >
                      {copy.prayer.madhabs[m].name}
                    </Chip>
                  ))}
                </div>

                {/* Selected madhhab ruling detail */}
                <div className="rounded-2xl border border-primary/30 bg-primary/8 px-4 py-3 space-y-1">
                  <p className="text-sm font-semibold text-ink">{selectedMadhabInfo.name} — {selectedMadhabInfo.shortRule}</p>
                  <p className="text-xs leading-relaxed text-ink-2">{selectedMadhabInfo.details}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMadhabCompare((v) => !v)}
                  className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  {showMadhabCompare ? copy.prayer.compareToggleHide : copy.prayer.compareToggleShow}
                  {showMadhabCompare ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                </button>

                {showMadhabCompare && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(['shafii', 'hanbali', 'hanafi', 'maliki'] as FourMadhab[]).map((m) => {
                      const info = copy.prayer.madhabs[m];
                      return (
                        <div
                          key={m}
                          className={cn(
                            'rounded-2xl border px-3.5 py-2.5 text-xs space-y-0.5',
                            qadaaMadhab === m ? 'border-primary/50 bg-primary/10' : 'border-separator bg-background/60',
                          )}
                        >
                          <p className="font-semibold text-ink">{info.name}</p>
                          <p className="text-ink-2 leading-relaxed">{info.shortRule}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Daily Qadaa capacity alongside the 5 daily prayers */}
              <div className="flex flex-col gap-2">
                <div>
                  <p className="text-sm font-medium text-ink">{copy.prayer.dailyQadaaLabel}</p>
                  <p className="text-xs text-ink-3">{copy.prayer.dailyQadaaHint}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 5, 10].map((n) => (
                    <Chip key={n} selected={qadaaDailyTarget === n} onClick={() => setQadaaDailyTarget(n)}>
                      +{n} {copy.prayer.perDayUnit}
                    </Chip>
                  ))}
                </div>
                {answers.prayerBacklog === 'years' && qadaaEstimate.totalPrayers > 0 && (
                  <p className="rounded-xl bg-sunken px-3.5 py-2 text-xs font-medium text-ink">
                    {copy.prayer.estimateSummary(
                      qadaaEstimate.totalPrayers,
                      qadaaEstimate.daysToFinish,
                      qadaaDailyTarget,
                      qadaaEstimate.includesWitr,
                    )}
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {screen === 'style' && (
        <>
          <ScreenHeading title={copy.style.title} hint={copy.style.hint} />
          <Stack>
            {WORKFLOW_STYLE_OPTIONS.map((opt, i) => {
              const loc = copy.style.options[opt.id];
              return (
                <ChoiceTile
                  key={opt.id}
                  index={i}
                  kind="radio"
                  selected={answers.workflowStyle === opt.id}
                  onClick={() => setAnswers((p) => ({ ...p, workflowStyle: opt.id }))}
                  icon={STYLE_ICONS[opt.id]}
                  title={loc.title}
                  subtitle={loc.subtitle}
                />
              );
            })}
          </Stack>
        </>
      )}

      {screen === 'intent' && (
        <>
          <ScreenHeading
            title={copy.intent.title}
            hint={copy.intent.hint}
          />
          <motion.div
            variants={stagger}
            initial="hidden"
            animate="show"
            className="flex flex-wrap gap-2.5"
          >
            {INTENTION_CHIP_OPTIONS.map((chip) => (
              <motion.div
                key={chip}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
              >
                <Chip selected={answers.intentionChips.includes(chip)} onClick={() => toggleIntentionChip(chip)}>
                  {copy.intent.chips[chip] ?? chip}
                </Chip>
              </motion.div>
            ))}
          </motion.div>
          <label htmlFor="onboarding-intention-input" className="mb-1.5 mt-7 block text-sm font-medium text-ink-2">
            {copy.intent.freeTextLabel}
          </label>
          <textarea
            id="onboarding-intention-input"
            rows={3}
            value={answers.freeTextGoal}
            onChange={(e) => setAnswers((p) => ({ ...p, freeTextGoal: e.target.value }))}
            placeholder={copy.intent.freeTextPlaceholder}
            className="w-full resize-none rounded-2xl border border-separator bg-raised px-4 py-3 text-base text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </>
      )}

      {screen === 'setup' && (
        <>
          <ScreenHeading title={copy.setup.title} hint={copy.setup.hint} />
          <div className="flex flex-wrap gap-2.5">
            <Chip
              selected={answers.context.hasDesktop}
              onClick={() => toggleContext('hasDesktop')}
              icon={<Monitor className="size-4" />}
            >
              {copy.setup.desktop}
            </Chip>
            <Chip
              selected={answers.context.hasIOS}
              onClick={() => toggleContext('hasIOS')}
              icon={<Smartphone className="size-4" />}
            >
              {copy.setup.phone}
            </Chip>
            <Chip
              selected={answers.context.wantAI}
              onClick={() => toggleContext('wantAI')}
              icon={<Bot className="size-4" />}
            >
              {copy.setup.ai}
            </Chip>
          </div>
          <div className="mt-8 flex flex-col gap-5 rounded-2xl border border-separator bg-raised/60 p-5">
            <Segmented
              label={copy.setup.tasksPerDay}
              value={answers.rhythm.tasksPerDay}
              onChange={(n) => setAnswers((p) => ({ ...p, rhythm: { ...p.rhythm, tasksPerDay: n } }))}
              options={([3, 5, 8] as const).map((n) => ({ value: n, label: String(n) }))}
            />
            <Segmented
              label={copy.setup.sleep}
              value={answers.rhythm.sleepHours}
              onChange={(h) => setAnswers((p) => ({ ...p, rhythm: { ...p.rhythm, sleepHours: h } }))}
              options={([7, 8, 9] as const).map((h) => ({ value: h, label: `${h}${copy.setup.hourUnit}` }))}
            />
            <Segmented
              label={copy.setup.screenTime}
              value={answers.rhythm.screenLimitHours}
              onChange={(h) => setAnswers((p) => ({ ...p, rhythm: { ...p.rhythm, screenLimitHours: h } }))}
              options={([4, 6, 8] as const).map((h) => ({ value: h, label: `${h}${copy.setup.hourUnit}` }))}
            />
          </div>
        </>
      )}

      {screen === 'summary' && (
        <div className="flex flex-col gap-5">
          <p className="text-sm font-medium text-ink-3">
            {recommendation.source === 'ai' ? copy.summary.builtWithAi : copy.summary.builtFromAnswers}
          </p>
          <WordReveal
            text={recommendation.profileLabel}
            className="max-w-[16ch] text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl"
          />
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.4 }}
            className="max-w-prose text-lg text-ink-2"
          >
            {recommendation.profileSummary}
          </motion.p>
          {recommendation.source === 'ai' && (
            <button
              type="button"
              onClick={() => applyRecommendationToLocalDraft(buildRecommendedSetup(answers))}
              className="inline-flex w-fit items-center gap-1.5 text-sm text-ink-3 underline-offset-4 hover:text-ink hover:underline"
            >
              <RotateCcw className="size-3.5" /> {copy.summary.useBasicPreset}
            </button>
          )}

          <div className="mt-2 flex flex-col gap-4">
            <p className="text-base font-semibold">{copy.summary.lookHeading}</p>
            <div className="flex flex-wrap gap-2.5">
              {(
                [
                  ['system', copy.summary.auto, <Monitor key="s" className="size-4" />],
                  ['light', copy.summary.light, <Sun key="l" className="size-4" />],
                  ['dark', copy.summary.dark, <Moon key="d" className="size-4" />],
                ] as const
              ).map(([mode, label, icon]) => (
                <Chip key={mode} selected={theme === mode} onClick={() => setTheme(mode)} icon={icon}>
                  {label}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Accent colour">
              {ACCENT_THEMES.map((ac: AccentTheme) => (
                <motion.button
                  key={ac}
                  type="button"
                  role="radio"
                  aria-checked={accentTheme === ac}
                  aria-label={ACCENT_THEME_LABELS[ac]}
                  title={ACCENT_THEME_LABELS[ac]}
                  onClick={() => setAccentTheme(ac)}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  animate={{ scale: accentTheme === ac ? 1.12 : 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                  className={cn(
                    'flex size-11 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-shadow',
                    accentTheme === ac ? 'ring-2 ring-ink' : 'ring-0'
                  )}
                  style={{ backgroundColor: ACCENT_HEX[ac] ?? '#52525b' }}
                >
                  {accentTheme === ac && <Check className="size-5 text-white" strokeWidth={3} />}
                </motion.button>
              ))}
            </div>
          </div>
        </div>
      )}

      {screen === 'modules' && (
        <>
          <ScreenHeading
            title={copy.modules.title}
            hint={copy.modules.hint}
          />
          <motion.div layout className="flex flex-wrap gap-2.5">
            {DEFAULT_DESKTOP_NAV.map((href) => {
              const locked = href === '/dashboard' || href === '/habits';
              const active = locked ? true : editableNavVisible[href] !== false;
              const Icon = NAV_ITEMS.find((n) => n.href === href)?.icon;
              return (
                <Chip
                  key={href}
                  selected={active}
                  disabled={locked}
                  icon={Icon ? <Icon size={16} /> : undefined}
                  onClick={() => setEditableNavVisible((prev) => ({ ...prev, [href]: !active }))}
                >
                  {translateText(navLabelMap.get(href) ?? href.replace('/', ''))}
                </Chip>
              );
            })}
          </motion.div>
        </>
      )}

      {screen === 'habits' && (
        <>
          <ScreenHeading
            title={copy.habits.title}
            hint={copy.habits.hint(selectedHabitCount)}
          />
          <Stack>
            {recommendation.starterHabits.map((h, i) => {
              const isDetox = h.habit_type === 'detox';
              return (
                <ChoiceTile
                  key={h.key}
                  index={i}
                  selected={Boolean(selectedHabitKeys[h.key])}
                  onClick={() => setSelectedHabitKeys((prev) => ({ ...prev, [h.key]: !prev[h.key] }))}
                  icon={isDetox ? <ShieldOff className="size-5" /> : <Flame className="size-5" />}
                  title={h.title}
                  titleDir="auto"
                  subtitle={h.description || (isDetox ? copy.habits.quit : copy.habits.build)}
                  trailing={<span className="text-sm tabular-nums text-ink-3">{h.time}</span>}
                />
              );
            })}
          </Stack>
          {recommendation.starterTasks.length > 0 && (
            <>
              <h2 className="mb-3 mt-8 text-lg font-semibold">{copy.habits.tasksForToday}</h2>
              <Stack>
                {recommendation.starterTasks.map((t, i) => (
                  <ChoiceTile
                    key={t.key}
                    index={i}
                    selected={Boolean(selectedTaskKeys[t.key])}
                    onClick={() => setSelectedTaskKeys((prev) => ({ ...prev, [t.key]: !prev[t.key] }))}
                    title={t.title}
                    titleDir="auto"
                  />
                ))}
              </Stack>
            </>
          )}
        </>
      )}

      {screen === 'location' && (
        <>
          <ScreenHeading
            title={copy.location.title}
            hint={copy.location.hint}
          />
          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3">
            <MapPin className="size-5 shrink-0 text-primary" />
            <div className="min-w-0">
              <span className="block text-xs font-medium text-ink-3">{copy.location.currentLocation}</span>
              <span className="block truncate text-base font-semibold text-ink" data-testid="prayer-location-label">
                {prayerLocationLabel}
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <input
                type="text"
                aria-label={copy.location.searchPlaceholder}
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder={copy.location.searchPlaceholder}
                className="h-12 w-full rounded-2xl border border-separator bg-raised px-4 text-base text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
              {isSearchingCity && <Loader2 className="absolute end-4 top-3.5 size-5 animate-spin text-ink-3" />}
            </div>
            <SecondaryButton onClick={handleDetectGps} disabled={isDetectingGps}>
              {isDetectingGps ? <Loader2 className="me-2 size-4 animate-spin" /> : <MapPin className="me-2 size-4" />}
              {copy.location.useMyLocation}
            </SecondaryButton>
          </div>
          <AnimatePresence initial={false}>
            {cityResults.length > 0 && (
              <motion.ul
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-2 divide-y divide-separator overflow-hidden rounded-2xl border border-separator bg-raised"
              >
                {cityResults.map((hit, i) => (
                  <li key={`${hit.label}-${i}`}>
                    <button
                      type="button"
                      onClick={() => handleSelectCity(hit)}
                      className="min-h-12 w-full px-4 text-start text-base text-ink transition-colors hover:bg-hover"
                    >
                      {hit.label}
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
          {gpsError && <p className="mt-2 text-sm text-destructive">{gpsError}</p>}

          {prayerTimes.length > 0 && (
            <motion.div
              variants={stagger}
              initial="hidden"
              animate="show"
              className="mt-8 grid grid-cols-3 gap-2.5 sm:grid-cols-6"
            >
              {prayerTimes.map((pt) => (
                <motion.div
                  key={pt.name}
                  variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
                  className={cn(
                    'rounded-2xl border px-2 py-3 text-center',
                    pt.isNext ? 'border-primary bg-primary/10' : 'border-separator bg-raised/70'
                  )}
                >
                  <span className="block text-xs font-medium text-ink-3">{translateText(pt.name)}</span>
                  <span className="mt-0.5 block text-base font-semibold tabular-nums text-ink">
                    {pt.time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </motion.div>
              ))}
            </motion.div>
          )}
        </>
      )}

      {screen === 'finish' && (
        <div className="flex flex-col gap-6">
          <motion.svg
            viewBox="0 0 52 52"
            className="size-16 text-primary"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <motion.circle
              cx="26"
              cy="26"
              r="23"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
            <motion.path
              d="M15 27l8 8 14-16"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.4, delay: 0.5, ease: 'easeOut' }}
            />
          </motion.svg>
          <ScreenHeading title={copy.finish.title} hint={copy.finish.hint} />
          <div>
            <label htmlFor="onboarding-first-task" className="mb-1.5 block text-sm font-medium text-ink-2">
              {copy.finish.firstTaskLabel}
            </label>
            <input
              id="onboarding-first-task"
              type="text"
              value={customFirstTask}
              onChange={(e) => setCustomFirstTask(e.target.value)}
              placeholder={copy.finish.firstTaskPlaceholder}
              className="h-12 w-full rounded-2xl border border-separator bg-raised px-4 text-base text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <div>
            <button
              type="button"
              onClick={() => setShowSyncHub((v) => !v)}
              aria-expanded={showSyncHub}
              className="inline-flex min-h-11 items-center gap-2 rounded-full text-base font-medium text-ink-2 transition-colors hover:text-ink"
            >
              {copy.finish.connectIntegrations}
              {showSyncHub ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>
            <AnimatePresence initial={false}>
              {showSyncHub && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="pt-3">
                    <DeviceSyncHub compact />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </OnboardingShell>
  );
}
