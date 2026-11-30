import type { AppLanguage } from './types';
import type {
  OnboardingFocusArea,
  OnboardingWorkflowStyle,
  PrayerBacklogAnswer,
} from '../onboardingRecommendations';
import type { QadaaMadhab } from '../../types/schema';

export type OnboardingGender = 'male' | 'female';
export type FourMadhab = Exclude<QadaaMadhab, 'custom'>;

export interface MadhabComparison {
  id: FourMadhab;
  name: string;
  minTakleefMale: number;
  minTakleefFemale: number;
  defaultTakleefMale: number;
  defaultTakleefFemale: number;
  includesWitr: boolean;
  shortRule: string;
  details: string;
}

export interface OnboardingCopy {
  skipSetup: string;
  takesAMinute: string;
  back: string;
  groups: { about: string; setup: string; finish: string };
  next: {
    welcome: string;
    focus: string;
    prayer: string;
    style: string;
    intent: string;
    setup: string;
    building: string;
    skipWait: string;
    summary: string;
    modules: string;
    habits: string;
    location: string;
    finish: string;
    tour: string;
  };
  welcome: {
    greeting: string;
    headline: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
  };
  focus: {
    title: string;
    hint: string;
    options: Record<OnboardingFocusArea, { title: string; subtitle: string }>;
  };
  prayer: {
    title: string;
    hint: string;
    options: Record<PrayerBacklogAnswer, { title: string; subtitle: string }>;
    detailsHeading: string;
    genderLabel: string;
    male: string;
    female: string;
    femaleNote: string;
    ageLabel: string;
    takleefLabel: string;
    yearsMissedLabel: string;
    madhabLabel: string;
    madhabHint: string;
    compareToggleShow: string;
    compareToggleHide: string;
    dailyQadaaLabel: string;
    dailyQadaaHint: string;
    perDayUnit: string;
    estimateSummary: (totalPrayers: number, days: number, daily: number, includesWitr: boolean) => string;
    madhabs: Record<FourMadhab, MadhabComparison>;
  };
  style: {
    title: string;
    hint: string;
    options: Record<OnboardingWorkflowStyle, { title: string; subtitle: string }>;
  };
  intent: {
    title: string;
    hint: string;
    chips: Record<string, string>;
    freeTextLabel: string;
    freeTextPlaceholder: string;
  };
  setup: {
    title: string;
    hint: string;
    desktop: string;
    phone: string;
    ai: string;
    tasksPerDay: string;
    sleep: string;
    screenTime: string;
    hourUnit: string;
  };
  summary: {
    builtWithAi: string;
    builtFromAnswers: string;
    useBasicPreset: string;
    lookHeading: string;
    auto: string;
    light: string;
    dark: string;
  };
  modules: {
    title: string;
    hint: string;
  };
  habits: {
    title: string;
    hint: (count: number) => string;
    quit: string;
    build: string;
    tasksForToday: string;
  };
  location: {
    title: string;
    hint: string;
    currentLocation: string;
    searchPlaceholder: string;
    useMyLocation: string;
  };
  finish: {
    title: string;
    hint: string;
    firstTaskLabel: string;
    firstTaskPlaceholder: string;
    connectIntegrations: string;
  };
}

function formatEstimate(days: number, lang: AppLanguage): string {
  if (days <= 0) return lang === 'en' ? '0 days' : '0 يوم';
  const years = Math.floor(days / 365);
  const months = Math.floor((days % 365) / 30);
  const remDays = days % 30;
  if (lang === 'en') {
    const parts: string[] = [];
    if (years > 0) parts.push(`${years}y`);
    if (months > 0) parts.push(`${months}m`);
    if (years === 0 && remDays > 0) parts.push(`${remDays}d`);
    return parts.join(' ') || '1d';
  }
  if (lang === 'ar-EG') {
    const parts: string[] = [];
    if (years > 0) parts.push(years === 1 ? 'سنة' : years === 2 ? 'سنتين' : `${years} سنين`);
    if (months > 0) parts.push(months === 1 ? 'شهر' : months === 2 ? 'شهرين' : `${months} شهور`);
    if (years === 0 && remDays > 0) parts.push(`${remDays} يوم`);
    return parts.join(' و ') || 'يوم';
  }
  const parts: string[] = [];
  if (years > 0) parts.push(years === 1 ? 'سنة' : years === 2 ? 'سنتان' : `${years} سنوات`);
  if (months > 0) parts.push(months === 1 ? 'شهر' : months === 2 ? 'شهران' : `${months} أشهر`);
  if (years === 0 && remDays > 0) parts.push(`${remDays} يومًا`);
  return parts.join(' و') || 'يوم واحد';
}

const EN_COPY: OnboardingCopy = {
  skipSetup: 'Skip setup',
  takesAMinute: 'Takes about a minute',
  back: 'Back',
  groups: { about: 'About you', setup: 'Your setup', finish: 'Finish' },
  next: {
    welcome: 'Start',
    focus: 'Next',
    prayer: 'Next',
    style: 'Next',
    intent: 'Next',
    setup: 'Build my setup',
    building: 'Building your setup',
    skipWait: 'Skip the wait',
    summary: 'Looks good',
    modules: 'Next',
    habits: 'Next',
    location: 'Next',
    finish: 'Enter lifeOS',
    tour: 'Take a 30s tour',
  },
  welcome: {
    greeting: 'As-salamu alaykum',
    headline: 'Set up lifeOS around your day.',
    subtitle: 'Answer a few questions and lifeOS shows only the pages and habits that fit. You can change any of it later.',
    nameLabel: 'What should we call you?',
    namePlaceholder: 'Your name',
  },
  focus: {
    title: 'What do you want help with?',
    hint: 'Pick as many as you like. Each one shapes your dashboard and pages.',
    options: {
      salah_anchor: { title: 'Guard 5 Prayers & Plan Around Salah', subtitle: 'Prayer times, a daily tracker and reminders' },
      quran_azkar: { title: 'Quran Wird & Daily Azkar', subtitle: 'Steady Khatmah pages, morning/evening Azkar & Al-Mulk' },
      jannah_detox: { title: 'Good Habits & Quitting Bad Ones', subtitle: 'Build steady routines and progressively quit harmful habits' },
      life_insights: { title: 'See What I Actually Spend Life On', subtitle: 'Honest Screen Time, Sleep & cross-domain Analytics' },
      tasks_focus: { title: 'Tasks, Weekly Planner & Deep Work', subtitle: 'Capture priorities, block time & run Pomodoro sessions' },
      finance_rizq: { title: 'Money Clarity & Budgets', subtitle: 'Track expenses, accounts & investments cleanly' },
      notes_brain: { title: 'Notes & Brain Dump', subtitle: 'Offload thoughts and turn them into structured actions' },
    },
  },
  prayer: {
    title: 'Do you have prayers to make up?',
    hint: 'Set up your Qadaa plan based on your age, gender, madhhab, and daily capacity.',
    options: {
      none: { title: 'No, I have prayed them all', subtitle: 'Nothing to make up. Qadaa stays out of your way.' },
      recent: { title: 'A few recent ones', subtitle: 'Starts an empty Qadaa tracker. Each missed prayer adds one.' },
      years: { title: 'Yes, prayers from past years', subtitle: 'Calculate your backlog with your age, gender, madhhab & daily pace.' },
    },
    detailsHeading: 'Your Qadaa calculation',
    genderLabel: 'Gender',
    male: 'Male',
    female: 'Female',
    femaleNote: 'Automatically excludes ~6 menstrual days/month from missed-prayer estimates.',
    ageLabel: 'Current age',
    takleefLabel: 'Puberty / Takleef age',
    yearsMissedLabel: 'Approx. years to make up',
    madhabLabel: 'Fiqh Madhhab (School)',
    madhabHint: 'Tap a madhhab to see how its Qadaa rules differ.',
    compareToggleShow: 'Compare all 4 madhhabs',
    compareToggleHide: 'Hide comparison',
    dailyQadaaLabel: 'Extra Qadaa prayers per day (with the 5 daily prayers)',
    dailyQadaaHint: 'How many make-up prayers can you realistically pray each day alongside your 5 obligatory prayers?',
    perDayUnit: '/day',
    estimateSummary: (total, days, daily, witr) =>
      `~${total.toLocaleString('en-US')} prayers${witr ? ' (incl. Witr)' : ''} · Finish in ~${formatEstimate(days, 'en')} at +${daily}/day alongside the 5 daily prayers.`,
    madhabs: {
      shafii: {
        id: 'shafii',
        name: "Shafi'i",
        minTakleefMale: 9,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: false,
        shortRule: 'Qadaa obligatory · Order (tartib) is recommended, not required',
        details: 'Qadaa is obligatory for missed fard prayers. Praying them in strict chronological order (tartib) is sunnah/recommended rather than a condition, making steady catch-up flexible. Witr is sunnah (not required in Qadaa).',
      },
      hanbali: {
        id: 'hanbali',
        name: 'Hanbali',
        minTakleefMale: 10,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: false,
        shortRule: 'Relied view: Qadaa obligatory with order · Scholarly view (Ibn Taymiyyah): Tawbah + nawafil',
        details: 'The relied-upon Hanbali school requires making up all missed fard prayers in order (tartib) unless time is tight or the backlog is large. A well-known scholarly view within the school (Ibn Taymiyyah) holds that deliberately abandoned prayers are repaired through sincere tawbah and abundant voluntary prayers.',
      },
      hanafi: {
        id: 'hanafi',
        name: 'Hanafi',
        minTakleefMale: 12,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: true,
        shortRule: 'Qadaa obligatory incl. Witr · Order waived once 6+ prayers are owed',
        details: 'Qadaa is obligatory for all 5 fard prayers plus Witr (which is wajib in the Hanafi school, making 6/day). Strict order (tartib) applies only when fewer than 6 prayers are owed; for larger backlogs, order is waived.',
      },
      maliki: {
        id: 'maliki',
        name: 'Maliki',
        minTakleefMale: 9,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: false,
        shortRule: 'Qadaa obligatory promptly · Order applies for ≤ 5 missed prayers',
        details: 'Qadaa is obligatory immediately according to ability (without harming health or livelihood). Order (tartib) is required with the current prayer when 5 or fewer prayers are owed; Witr is not made up.',
      },
    },
  },
  style: {
    title: 'How do you plan your day?',
    hint: 'This sets which pages sit closest to hand.',
    options: {
      prayer_anchored: { title: 'Anchor around the 5 prayers', subtitle: 'Plan tasks & routines between Fajr, Dhuhr, Asr, Maghrib & Isha' },
      time_blocked: { title: 'Structured & time-blocked', subtitle: 'Use Calendar & Weekly Planner to lock in deep work' },
      capture_first: { title: 'Brain-dump fast, organize later', subtitle: 'Quick capture everything first, then sort into tasks & notes' },
      minimal_calm: { title: 'Calm essentials only', subtitle: 'Hide secondary modules at first so the workspace stays quiet' },
    },
  },
  intent: {
    title: 'Anything you want to build or quit?',
    hint: 'Tap a few, or write your own. We turn these into starter habits.',
    chips: {
      'Pray Fajr on time': 'Pray Fajr on time',
      'Quit late-night scrolling': 'Quit late-night scrolling',
      'Daily Quran & Azkar': 'Daily Quran & Azkar',
      'Guard tongue & gaze': 'Guard tongue & gaze',
      'Stop procrastinating': 'Stop procrastinating',
      'Sleep before midnight': 'Sleep before midnight',
    },
    freeTextLabel: 'In your own words (optional)',
    freeTextPlaceholder: 'Stop missing Fajr, quit late-night YouTube, finish my thesis',
  },
  setup: {
    title: 'Your devices and daily limits',
    hint: 'Used for reminders, sync and your weekly review.',
    desktop: 'PC or web',
    phone: 'Phone (Android / iPhone)',
    ai: 'AI suggestions',
    tasksPerDay: 'Tasks per day',
    sleep: 'Sleep',
    screenTime: 'Screen time up to',
    hourUnit: 'h',
  },
  summary: {
    builtWithAi: 'Built with AI from your answers',
    builtFromAnswers: 'Built from your answers',
    useBasicPreset: 'Use the basic preset instead',
    lookHeading: 'How should it look?',
    auto: 'Auto',
    light: 'Light',
    dark: 'Dark',
  },
  modules: {
    title: 'Which pages go in your sidebar?',
    hint: 'We picked these from your answers. Tap to add or remove. All pages stay available in Settings.',
  },
  habits: {
    title: 'Starter habits and tasks',
    hint: (count) => `${count} habit${count === 1 ? '' : 's'} selected. Untick anything you don't want.`,
    quit: 'Quit',
    build: 'Build',
    tasksForToday: 'Tasks for today',
  },
  location: {
    title: 'Where do you pray?',
    hint: 'Used for prayer times and reminders.',
    currentLocation: 'Current location',
    searchPlaceholder: 'Search your city',
    useMyLocation: 'Use my location',
  },
  finish: {
    title: "You're ready",
    hint: "One last thing, then you're in.",
    firstTaskLabel: 'Add a task for today (optional)',
    firstTaskPlaceholder: 'Call parents after Asr',
    connectIntegrations: 'Connect screen time, sleep and bank SMS',
  },
};

const AR_COPY: OnboardingCopy = {
  skipSetup: 'تخطي الإعداد',
  takesAMinute: 'يستغرق نحو دقيقة واحدة',
  back: 'رجوع',
  groups: { about: 'عنك', setup: 'إعدادك', finish: 'الإنهاء' },
  next: {
    welcome: 'ابدأ',
    focus: 'التالي',
    prayer: 'التالي',
    style: 'التالي',
    intent: 'التالي',
    setup: 'بناء إعدادي',
    building: 'جارٍ تجهيز إعدادك',
    skipWait: 'تخطي الانتظار',
    summary: 'ممتاز، متابعة',
    modules: 'التالي',
    habits: 'التالي',
    location: 'التالي',
    finish: 'الدخول إلى lifeOS',
    tour: 'جولة سريعة (30ث)',
  },
  welcome: {
    greeting: 'السلام عليكم',
    headline: 'اضبط lifeOS ليناسب يومك.',
    subtitle: 'أجب عن بضعة أسئلة ليُظهر لك lifeOS الصفحات والعادات المناسبة فقط، ويمكنك تعديل أي شيء لاحقًا.',
    nameLabel: 'بماذا نناديك؟',
    namePlaceholder: 'اسمك',
  },
  focus: {
    title: 'بماذا تريد أن أساعدك؟',
    hint: 'اختر ما يناسبك. كل خيار يخصّص لوحة التحكم والأقسام الظاهرة لك.',
    options: {
      salah_anchor: { title: 'المحافظة على الصلوات الخمس', subtitle: 'مواقيت الصلاة، متابعة يومية، وتنبيهات قبل الأذان' },
      quran_azkar: { title: 'وِرد القرآن والأذكار اليومية', subtitle: 'متابعة الختمة، أذكار الصباح والمساء، وسورة المُلك' },
      jannah_detox: { title: 'بناء العادات وترك العادات السلبية', subtitle: 'بناء روتين صالح والإقلاع التدريجي عن العادات الضارة' },
      life_insights: { title: 'معرفة أين يذهب وقتي فعليًا', subtitle: 'تتبّع وقت الشاشة والنوم والتحليلات الشاملة' },
      tasks_focus: { title: 'المهام والمخطط الأسبوعي والتركيز', subtitle: 'ترتيب الأولويات، تخطيط الأسبوع، وجلسات بومودورو' },
      finance_rizq: { title: 'تنظيم المال والميزانية', subtitle: 'تتبّع المصروفات والحسابات البنكية والاستثمارات' },
      notes_brain: { title: 'الملاحظات وتفريغ الأفكار', subtitle: 'تدوين الأفكار بسرعة وتحويلها إلى مهام واضحة' },
    },
  },
  prayer: {
    title: 'هل عليك صلوات فائتة للقضاء؟',
    hint: 'احسب خطة القضاء بدقة وفق عمرك وجنسك ومذهبك وقدرتك اليومية.',
    options: {
      none: { title: 'لا، أحافظ على صلواتي كاملة', subtitle: 'لا توجد فوائت. سيبقى قسم القضاء غير ظاهر.' },
      recent: { title: 'بضع صلوات قريبة فقط', subtitle: 'يبدأ عدادًا فارغًا، وكل صلاة تُسجَّل فائتة تُضاف إليه.' },
      years: { title: 'نعم، فوائت من سنوات سابقة', subtitle: 'احسب الفوائت حسب العمر والنوع والمذهب والقدرة اليومية.' },
    },
    detailsHeading: 'تفاصيل خطة القضاء',
    genderLabel: 'النوع',
    male: 'ذكر',
    female: 'أنثى',
    femaleNote: 'يُخصم تلقائيًا نحو 6 أيام شهريًا لأيام العذر الشرعي من تقدير الفوائت.',
    ageLabel: 'عمرك الحالي',
    takleefLabel: 'سن البلوغ / التكليف',
    yearsMissedLabel: 'عدد السنوات التقريبي للقضاء',
    madhabLabel: 'المذهب الفقهي',
    madhabHint: 'اختر مذهبك لمعرفة الفروق الفقهية في قضاء الفوائت.',
    compareToggleShow: 'مقارنة المذاهب الأربعة',
    compareToggleHide: 'إخفاء المقارنة',
    dailyQadaaLabel: 'كم صلاة قضاء تستطيع أداءها يوميًا (مع الفروض الخمسة)؟',
    dailyQadaaHint: 'اختر العدد الواقعي الذي تلتزم به يوميًا بجانب الصلوات الخمس المفروضة.',
    perDayUnit: '/يوم',
    estimateSummary: (total, days, daily, witr) =>
      `نحو ${total.toLocaleString('en-US')} صلاة${witr ? ' (شاملة الوتر)' : ''} · تنتهي خلال ${formatEstimate(days, 'ar')} بمعدل +${daily} صلوات قضاء يوميًا مع الفروض الخمسة.`,
    madhabs: {
      shafii: {
        id: 'shafii',
        name: 'الشافعي',
        minTakleefMale: 9,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: false,
        shortRule: 'القضاء واجب · الترتيب مستحب وليس شرطًا',
        details: 'يجب قضاء جميع الصلوات المفروضة الفائتة، والترتيب بينها وبين الحاضرة سنة مستحبة لا شرط صحة، مما يمنح مرونة في القضاء. ولا يُقضى الوتر وجوبًا.',
      },
      hanbali: {
        id: 'hanbali',
        name: 'الحنبلي',
        minTakleefMale: 10,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: false,
        shortRule: 'المعتمد: القضاء واجب مع الترتيب · ورأي ابن تيمية: التوبة وكثرة النوافل',
        details: 'المذهب المعتمد يوجب قضاء الفوائت مع الترتيب إلا عند كثرتها أو ضيق الوقت. وهناك قول معروف داخل المذهب (اختاره ابن تيمية) أن التارك عمدًا يكفيه التوبة الصادقة والإكثار من النوافل.',
      },
      hanafi: {
        id: 'hanafi',
        name: 'الحنفي',
        minTakleefMale: 12,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: true,
        shortRule: 'القضاء واجب شاملًا الوتر · يسقط الترتيب عند 6 فوائت فأكثر',
        details: 'يجب قضاء الفروض الخمسة إضافة إلى الوتر (لأنه واجب عند الحنفية، أي 6 صلوات لليوم). ويجب الترتيب فقط إن كانت الفوائت أقل من 6 صلوات، ويسقط إذا بلغت 6 فأكثر.',
      },
      maliki: {
        id: 'maliki',
        name: 'المالكي',
        minTakleefMale: 9,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: false,
        shortRule: 'القضاء واجب فورًا حسب الاستطاعة · الترتيب لـ 5 فوائت فأقل',
        details: 'يجب قضاء الفوائت فورًا بقدر الطاقة دون مشقة تضر بالبدن أو المعيشة. ويجب الترتيب مع الحاضرة في الفوائت اليسيرة (5 صلوات فأقل)، ولا يُقضى الوتر.',
      },
    },
  },
  style: {
    title: 'كيف تخطّط ليومك؟',
    hint: 'يحدّد هذا الصفحات الأقرب إلى يدك.',
    options: {
      prayer_anchored: { title: 'الربط بالصلوات الخمس', subtitle: 'توزيع المهام والعادات بين الفجر والظهر والعصر والمغرب والعشاء' },
      time_blocked: { title: 'منظّم ومجدوَل بالساعة', subtitle: 'الاعتماد على التقويم والمخطط الأسبوعي للعمل العميق' },
      capture_first: { title: 'تفريغ سريع ثم تنظيم', subtitle: 'تدوين كل ما يخطر أولًا ثم تحويله لمهام وملاحظات' },
      minimal_calm: { title: 'الأساسيات الهادئة فقط', subtitle: 'إخفاء الأقسام الثانوية في البداية لتبقى الواجهة هادئة' },
    },
  },
  intent: {
    title: 'هل هناك عادات تريد بناءها أو تركها؟',
    hint: 'اختر ما يناسبك أو اكتب هدفك، وسنحوّلها إلى عادات بداية.',
    chips: {
      'Pray Fajr on time': 'صلاة الفجر في وقتها',
      'Quit late-night scrolling': 'ترك تصفح الهاتف ليلًا',
      'Daily Quran & Azkar': 'القرآن والأذكار يوميًا',
      'Guard tongue & gaze': 'حفظ اللسان والبصر',
      'Stop procrastinating': 'التوقف عن التسويف',
      'Sleep before midnight': 'النوم قبل منتصف الليل',
    },
    freeTextLabel: 'بكلماتك الخاصة (اختياري)',
    freeTextPlaceholder: 'المحافظة على الفجر، تقليل يوتيوب ليلًا، إنهاء مشروعي',
  },
  setup: {
    title: 'أجهزتك وأهدافك اليومية',
    hint: 'تُستخدم للتذكيرات والمزامنة والمراجعة الأسبوعية.',
    desktop: 'الكمبيوتر أو الويب',
    phone: 'الهاتف (أندرويد / آيفون)',
    ai: 'اقتراحات الذكاء الاصطناعي',
    tasksPerDay: 'المهام يوميًا',
    sleep: 'ساعات النوم',
    screenTime: 'حد وقت الشاشة',
    hourUnit: 'س',
  },
  summary: {
    builtWithAi: 'أُعدّ بالذكاء الاصطناعي من إجاباتك',
    builtFromAnswers: 'أُعدّ بناءً على إجاباتك',
    useBasicPreset: 'استخدام الإعداد الأساسي بدلًا من ذلك',
    lookHeading: 'كيف تفضّل المظهر؟',
    auto: 'تلقائي',
    light: 'فاتح',
    dark: 'داكن',
  },
  modules: {
    title: 'ما الأقسام التي تظهر في القائمة؟',
    hint: 'اخترنا هذه بناءً على إجاباتك. اضغط للإضافة أو الإزالة، وكل الأقسام متاحة دائمًا في الإعدادات.',
  },
  habits: {
    title: 'عادات ومهام البداية',
    hint: (count) => `تم اختيار ${count} عادة. أزل التحديد عمّا لا تريده.`,
    quit: 'إقلاع',
    build: 'بناء',
    tasksForToday: 'مهام اليوم',
  },
  location: {
    title: 'أين تقيم لحساب مواقيت الصلاة؟',
    hint: 'تُستخدم لمواقيت الصلاة والتنبيهات.',
    currentLocation: 'الموقع الحالي',
    searchPlaceholder: 'ابحث عن مدينتك',
    useMyLocation: 'استخدام موقعي',
  },
  finish: {
    title: 'أنت جاهز الآن',
    hint: 'خطوة أخيرة وتبدأ يومك.',
    firstTaskLabel: 'أضف مهمة لليوم (اختياري)',
    firstTaskPlaceholder: 'الاتصال بالوالدين بعد العصر',
    connectIntegrations: 'ربط وقت الشاشة والنوم ورسائل البنوك',
  },
};

const AR_EG_COPY: OnboardingCopy = {
  skipSetup: 'عدّي الإعداد',
  takesAMinute: 'هياخد دقيقة واحدة',
  back: 'رجوع',
  groups: { about: 'عنك', setup: 'تظبيطك', finish: 'خلاص جاهز' },
  next: {
    welcome: 'ابدأ',
    focus: 'اللي بعده',
    prayer: 'اللي بعده',
    style: 'اللي بعده',
    intent: 'اللي بعده',
    setup: 'ظبّطلي البرنامج',
    building: 'بنظبّطلك البرنامج…',
    skipWait: 'كمّل على طول',
    summary: 'تمام، كمّل',
    modules: 'اللي بعده',
    habits: 'اللي بعده',
    location: 'اللي بعده',
    finish: 'ادخل على lifeOS',
    tour: 'جولة سريعة (30ث)',
  },
  welcome: {
    greeting: 'السلام عليكم',
    headline: 'ظبّط lifeOS على مقاس يومك.',
    subtitle: 'جاوب على كام سؤال سريع وهنظهرلك الأقسام والعادات اللي تهمك بس، وتقدر تغير أي حاجة بعدين.',
    nameLabel: 'نناديك بإيه؟',
    namePlaceholder: 'اسمك',
  },
  focus: {
    title: 'تحب أساعدك في إيه؟',
    hint: 'اختار كل اللي يهمك. كل اختيار هيظبّطلك الرئيسية والأقسام.',
    options: {
      salah_anchor: { title: 'أحافظ على الخمس صلوات', subtitle: 'مواعيد الصلاة، متابعة كل يوم، وتنبيهات قبل الأذان' },
      quran_azkar: { title: 'وِرد القرآن والأذكار اليومية', subtitle: 'ختمتك، أذكار الصباح والمساء، وسورة المُلك' },
      jannah_detox: { title: 'أبني عادات حلوة وأبطّل الوحشة', subtitle: 'روتين يومي كويس وتبطيل تدريجي للعادات اللي بتضيع وقتك' },
      life_insights: { title: 'أعرف وقتي بيروح فين بجد', subtitle: 'وقت الشاشة، النوم، وإحصائيات واضحة ليومك' },
      tasks_focus: { title: 'المهام وخطة الأسبوع والتركيز', subtitle: 'رتّب اللي وراك، خطّط لأسبوعك، واشتغل بجلسات تركيز' },
      finance_rizq: { title: 'أفهم فلوسي ومصاريف الشهر', subtitle: 'تابع مصاريفك وبنوكك ومحافظك والميزانية بسهولة' },
      notes_brain: { title: 'النوتس والفضفضة السريعة', subtitle: 'اكتب اللي في دماغك بسرعة وحوّله لمهام واضحة' },
    },
  },
  prayer: {
    title: 'عليك صلوات فائتة محتاج تقضيها؟',
    hint: 'هنحسبلك خطة القضاء على حسب سنك ونوعك ومذهبك وتقدر تصلي قد إيه في اليوم.',
    options: {
      none: { title: 'لأ، الحمد لله مفيش فوائت', subtitle: 'مش هنشغلك بقسم القضاء وهيفضل مخفي.' },
      recent: { title: 'كام صلاة قريبين بس', subtitle: 'هنبدأ عداد فاضي، وأي صلاة تفوتك هتتزود لوحدها.' },
      years: { title: 'أيوه، صلوات من سنين فاتت', subtitle: 'هنحسبلك العدد حسب سنك ونوعك ومذهبك وتقدر تصلي كام قضاء في اليوم.' },
    },
    detailsHeading: 'حسبة القضاء بتاعتك',
    genderLabel: 'النوع',
    male: 'ذكر',
    female: 'أنثى',
    femaleNote: 'بنخصم تلقائي حوالي 6 أيام في الشهر لأيام العذر الشرعي من الحسبة.',
    ageLabel: 'عندك كام سنة؟',
    takleefLabel: 'سن البلوغ / التكليف',
    yearsMissedLabel: 'تقريبًا كام سنة عايز تقضيهم؟',
    madhabLabel: 'المذهب الفقهي',
    madhabHint: 'اختار مذهبك وشوف الفرق بين المذاهب في القضاء.',
    compareToggleShow: 'شوف الفرق بين الـ 4 مذاهب',
    compareToggleHide: 'اقفل المقارنة',
    dailyQadaaLabel: 'تقدر تصلي كام صلاة قضاء في اليوم (مع الـ 5 فروض)؟',
    dailyQadaaHint: 'اختار عدد واقعي تقدر تواظب عليه كل يوم جنب الصلوات الخمس الأساسية.',
    perDayUnit: '/يوم',
    estimateSummary: (total, days, daily, witr) =>
      `حوالي ${total.toLocaleString('en-US')} صلاة${witr ? ' (بالوتر)' : ''} · هتخلصهم في ${formatEstimate(days, 'ar-EG')} لو صليت +${daily} قضاء كل يوم مع الـ 5 فروض.`,
    madhabs: {
      shafii: {
        id: 'shafii',
        name: 'الشافعي',
        minTakleefMale: 9,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: false,
        shortRule: 'القضاء واجب · الترتيب مستحب ومش شرط',
        details: 'عند الشافعية قضاء الفروض الفائتة واجب، والترتيب بينها وبين صلاة الوقت سنة مستحبة مش شرط صحة، فبتقدر تقضي بمرونة. والوتر مش واجب قضاءه.',
      },
      hanbali: {
        id: 'hanbali',
        name: 'الحنبلي',
        minTakleefMale: 10,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: false,
        shortRule: 'المعتمد: القضاء واجب بالترتيب · ورأي ابن تيمية: التوبة وكثرة النوافل',
        details: 'المعتمد عند الحنابلة إن قضاء الفوائت واجب وبالترتيب إلا لو كتيرة أو الوقت ضيق. وفي رأي مشهور في المذهب (ابن تيمية) إن اللي فات عمدًا كفارته التوبة الصادقة وكثرة النوافل.',
      },
      hanafi: {
        id: 'hanafi',
        name: 'الحنفي',
        minTakleefMale: 12,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: true,
        shortRule: 'القضاء واجب ومعاه الوتر · الترتيب بيسقط لو 6 صلوات أو أكتر',
        details: 'عند الحنفية قضاء الخمس فروض واجب ومعاهم الوتر كمان (يعني 6 صلوات لليوم). الترتيب لازم بس لو الفوائت أقل من 6 صلوات، ولو أكتر بيسقط الترتيب.',
      },
      maliki: {
        id: 'maliki',
        name: 'المالكي',
        minTakleefMale: 9,
        minTakleefFemale: 9,
        defaultTakleefMale: 15,
        defaultTakleefFemale: 12,
        includesWitr: false,
        shortRule: 'القضاء واجب على قد طاقتك · الترتيب لو 5 فوائت أو أقل',
        details: 'عند المالكية القضاء واجب فورًا على قد قدرتك من غير ما يضر صحتك أو شغلك. الترتيب مع صلاة الوقت مطلوب لو الفوائت 5 صلوات أو أقل، والوتر مش بيتقضى.',
      },
    },
  },
  style: {
    title: 'بتحب ترتّب يومك إزاي؟',
    hint: 'ده بيحدد إيه الأقسام اللي تبقى قدامك على طول.',
    options: {
      prayer_anchored: { title: 'مربوط بالخمس صلوات', subtitle: 'رتّب مهامك وعاداتك بين الفجر والضهر والعصر والمغرب والعشا' },
      time_blocked: { title: 'مواعيد ثابتة بالساعة', subtitle: 'استخدم التقويم وخطة الأسبوع عشان تحجز وقت للتركيز' },
      capture_first: { title: 'اكتب بسرعة ورتّب بعدين', subtitle: 'فضفض كل اللي في دماغك الأول وبعدين حوّله لمهام ونوتس' },
      minimal_calm: { title: 'الأساسيات وبس', subtitle: 'اخفي الأقسام الكتيرة في الأول عشان الشاشة تفضل هادية' },
    },
  },
  intent: {
    title: 'في عادات عايز تبنيها أو تبطّلها؟',
    hint: 'دوس على اللي يناسبك أو اكتب بنفسك، وهنعملهملك عادات جاهزة.',
    chips: {
      'Pray Fajr on time': 'أصلي الفجر في وقته',
      'Quit late-night scrolling': 'أبطّل سكرول بالليل',
      'Daily Quran & Azkar': 'قرآن وأذكار كل يوم',
      'Guard tongue & gaze': 'أحفظ لساني وبصري',
      'Stop procrastinating': 'أبطّل تسويف',
      'Sleep before midnight': 'أنام قبل الساعة 12',
    },
    freeTextLabel: 'بكلامك إنت (اختياري)',
    freeTextPlaceholder: 'أصلي الفجر حاضر، أقلل يوتيوب بالليل، أخلص مشروعي',
  },
  setup: {
    title: 'أجهزتك وأهداف يومك',
    hint: 'بنستخدمها في التذكيرات والمزامنة وملخص الأسبوع.',
    desktop: 'الكمبيوتر أو الويب',
    phone: 'الموبايل (أندرويد / آيفون)',
    ai: 'مساعدة الذكاء الاصطناعي',
    tasksPerDay: 'مهام في اليوم',
    sleep: 'ساعات النوم',
    screenTime: 'أقصى وقت للشاشة',
    hourUnit: 'س',
  },
  summary: {
    builtWithAi: 'اتظبّط بالذكاء الاصطناعي من إجاباتك',
    builtFromAnswers: 'اتظبّط على حسب إجاباتك',
    useBasicPreset: 'استخدم الإعداد البسيط بداله',
    lookHeading: 'تحب الشكل يبقى إزاي؟',
    auto: 'تلقائي',
    light: 'فاتح',
    dark: 'غامق',
  },
  modules: {
    title: 'إيه الأقسام اللي تظهر في القايمة؟',
    hint: 'اختارنالك دول من إجاباتك. دوس عشان تزوّد أو تشيل، وكله موجود دايمًا في الإعدادات.',
  },
  habits: {
    title: 'عادات ومهام تبدأ بيها',
    hint: (count) => `مختار ${count} عادة. شيل العلامة من أي حاجة مش عايزها.`,
    quit: 'تبطيل',
    build: 'بناء',
    tasksForToday: 'مهام النهاردة',
  },
  location: {
    title: 'إنت فين عشان مواعيد الصلاة؟',
    hint: 'بنحسب بيها مواعيد الصلاة والتنبيهات.',
    currentLocation: 'المكان الحالي',
    searchPlaceholder: 'دوّر على مدينتك',
    useMyLocation: 'حدد مكاني تلقائي',
  },
  finish: {
    title: 'كده إنت جاهز',
    hint: 'آخر حاجة صغيرة وبعدين ندخل على يومك.',
    firstTaskLabel: 'ضيف مهمة للنهاردة (اختياري)',
    firstTaskPlaceholder: 'أكلم البيت بعد العصر',
    connectIntegrations: 'اربط وقت الشاشة والنوم ورسايل البنوك',
  },
};

export function getOnboardingCopy(lang: AppLanguage): OnboardingCopy {
  if (lang === 'ar-EG') return AR_EG_COPY;
  if (lang === 'ar') return AR_COPY;
  return EN_COPY;
}

/** Estimate total missed prayers considering gender (female menstrual exemption ~6d/mo) & madhhab (Hanafi Witr). */
export function estimateQadaaTotal(params: {
  yearsMissed: number;
  gender: OnboardingGender;
  madhab: QadaaMadhab;
  dailyQadaa: number;
}) {
  const daysPerYear = params.gender === 'female' ? 354 - 72 : 354; // ~6 exempt days/month across 12 lunar months
  const prayersPerDay = params.madhab === 'hanafi' ? 6 : 5;
  const targetPerPrayer = Math.max(0, Math.round(params.yearsMissed * daysPerYear));
  const totalPrayers = targetPerPrayer * prayersPerDay;
  const daysToFinish = params.dailyQadaa > 0 ? Math.ceil(totalPrayers / params.dailyQadaa) : 0;
  return {
    targetPerPrayer,
    totalPrayers,
    daysToFinish,
    includesWitr: params.madhab === 'hanafi',
  };
}
