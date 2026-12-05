/**
 * In-memory fixture rows for Android demo mode (see demoMode.ts). Dates are relative to `now`
 * so the dashboard always has "today" content. Shapes follow src/types/schema.ts.
 */
import type {
  CalendarEvent,
  Habit,
  HabitLog,
  InBodyScan,
  Note,
  NoteFolder,
  SleepStage,
  Tag,
  Task,
  TaskList,
  Transaction,
  UserBank,
} from '../../types/schema';
import { DEMO_USER_ID } from './demoMode';

export type DemoRow = Record<string, unknown>;
export type DemoTables = Record<string, DemoRow[]>;

/** Tables the acceptance criteria require fixtures for (tests assert each is non-empty). */
export const DEMO_REQUIRED_TABLES = [
  'tasks',
  'task_lists',
  'habits',
  'habit_logs',
  'transactions',
  'calendar_events',
  'inbody_scans',
  'sleep_stages',
  'notes',
  'user_app_settings',
] as const;

const uid = (group: number, n: number) =>
  `de30${group.toString(16).padStart(4, '0')}-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function buildDemoFixtures(now: Date = new Date()): DemoTables {
  const iso = now.toISOString();
  const day = (offset: number, h = 9, m = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    d.setHours(h, m, 0, 0);
    return d;
  };
  const stamps = { created_at: iso, updated_at: iso };
  const owner = { user_id: DEMO_USER_ID };

  const task_lists: (TaskList & { user_id: string })[] = [
    { id: uid(1, 1), name: 'Personal', color: '#6750A4', icon: 'User', sort_order: 0, is_default: true, ...owner, ...stamps },
    { id: uid(1, 2), name: 'Work', color: '#006A6A', icon: 'Briefcase', sort_order: 1, is_default: false, ...owner, ...stamps },
  ];

  const tags: (Tag & { user_id: string })[] = [
    { id: uid(2, 1), name: 'errand', color: '#B3261E', ...owner, created_at: iso },
    { id: uid(2, 2), name: 'deep-work', color: '#386A20', ...owner, created_at: iso },
  ];

  const taskBase = {
    is_completed: false,
    recurrence: 'none' as const,
    tag_ids: [] as string[],
    parent_id: null,
    ...owner,
    ...stamps,
  };
  const tasks: Task[] = [
    { ...taskBase, id: uid(3, 1), title: 'Review quarterly budget', priority: 'high', due_date: ymd(day(0)), due_time: '10:00', list_id: uid(1, 2), tag_ids: [uid(2, 2)], duration_minutes: 60 },
    { ...taskBase, id: uid(3, 2), title: 'Buy groceries', priority: 'medium', due_date: ymd(day(0)), due_time: '18:30', list_id: uid(1, 1), tag_ids: [uid(2, 1)] },
    { ...taskBase, id: uid(3, 3), title: 'Call the dentist', priority: 'low', due_date: ymd(day(1)), list_id: uid(1, 1) },
    { ...taskBase, id: uid(3, 4), title: 'Draft project proposal', priority: 'high', due_date: ymd(day(2)), list_id: uid(1, 2), is_flagged: true },
    { ...taskBase, id: uid(3, 5), title: 'Morning run', priority: 'none', due_date: ymd(day(0)), due_time: '07:00', list_id: uid(1, 1), is_completed: true, completed_at: day(0, 7, 40).toISOString() },
    { ...taskBase, id: uid(3, 6), title: 'Read 20 pages', priority: 'none', list_id: uid(1, 1), recurrence: 'daily' },
  ];

  const habitBase = {
    frequency: 'Daily' as const,
    target_count: 1,
    habit_type: 'standard' as const,
    adherence_weight: 1,
    is_archived: false,
    notify_enabled: false,
    ...owner,
    ...stamps,
  };
  const habits: Habit[] = [
    { ...habitBase, id: uid(4, 1), title: 'Drink water', color: '#0061A4', icon: 'Droplet' },
    { ...habitBase, id: uid(4, 2), title: 'Meditate', color: '#6750A4', icon: 'Brain', time: '06:30' },
    { ...habitBase, id: uid(4, 3), title: 'Workout', color: '#B3261E', icon: 'Dumbbell', frequency: 'Weekly', target_count: 4, week_days: [0, 2, 4, 6] },
  ];

  const habit_logs: HabitLog[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    habits.forEach((h, i) => {
      if ((offset + i) % 3 === 0 && !(offset === 0 && i === 2)) {
        habit_logs.push({
          id: uid(5, habit_logs.length + 1),
          habit_id: h.id,
          ...owner,
          date: ymd(day(offset)),
          completed: true,
          completed_at: day(offset, 8).toISOString(),
        });
      }
    });
  }

  const txBase = { is_recurring: false, ...owner, ...stamps };
  const transactions: Transaction[] = [
    { ...txBase, id: uid(6, 1), type: 'income', category: 'salary', amount: 42000, description: 'Monthly salary', date: ymd(day(-3)), direction: 'In', bank: 'Demo Bank' },
    { ...txBase, id: uid(6, 2), type: 'expense', category: 'food', amount: 380, description: 'Lunch with team', date: ymd(day(0)), time: '13:15', direction: 'Out', bank: 'Demo Bank', source: 'sms', processing_notes: 'sms_dedup=demo' },
    { ...txBase, id: uid(6, 3), type: 'expense', category: 'transport', amount: 120, description: 'Ride to office', date: ymd(day(-1)), direction: 'Out' },
    { ...txBase, id: uid(6, 4), type: 'expense', category: 'utilities', amount: 950, description: 'Electricity bill', date: ymd(day(-2)), direction: 'Out', is_recurring: true },
    { ...txBase, id: uid(6, 5), type: 'expense', category: 'shopping', amount: 1600, description: 'Running shoes', date: ymd(day(-4)), direction: 'Out' },
  ];
  const user_banks: UserBank[] = [{ id: uid(7, 1), name: 'Demo Bank', ...owner, created_at: iso }];

  const evBase = { type: 'Event' as const, all_day: false, recurrence: 'none' as const, ...owner, ...stamps };
  const calendar_events: CalendarEvent[] = [
    { ...evBase, id: uid(8, 1), title: 'Team stand-up', start_time: day(0, 9, 30).toISOString(), end_time: day(0, 9, 45).toISOString(), color: '#006A6A', recurrence: 'daily' },
    { ...evBase, id: uid(8, 2), title: 'Design review', start_time: day(0, 14).toISOString(), end_time: day(0, 15).toISOString(), color: '#6750A4', location: 'Room 2' },
    { ...evBase, id: uid(8, 3), title: 'Dinner with family', start_time: day(1, 19).toISOString(), end_time: day(1, 21).toISOString(), color: '#B3261E' },
    { ...evBase, id: uid(8, 4), title: 'Project deadline', type: 'Deadline', all_day: true, start_time: day(3, 0).toISOString(), end_time: day(3, 23, 59).toISOString(), color: '#7D5260' },
  ];

  const inbody_scans: (InBodyScan & { user_id: string })[] = [
    { id: uid(9, 1), date: day(-30).toISOString(), weight: 79.4, skeletal_muscle_mass: 35.1, body_fat_percent: 19.8, visceral_fat_level: 7, bmr_kcal: 1720, bmi: 24.5, ...owner, ...stamps },
    { id: uid(9, 2), date: day(-2).toISOString(), weight: 78.1, skeletal_muscle_mass: 35.6, body_fat_percent: 18.6, visceral_fat_level: 6, bmr_kcal: 1735, bmi: 24.1, ...owner, ...stamps },
  ];

  // One night per day for the last 7 days: 23:30 → 07:00 with stages.
  const sleep_stages: SleepStage[] = [];
  const stagePlan: [SleepStage['stage'], number][] = [
    ['Core', 90], ['Deep', 60], ['REM', 45], ['Core', 120], ['Awake', 10], ['REM', 60], ['Core', 65],
  ];
  for (let night = -7; night < 0; night++) {
    let t = day(night, 23, 30).getTime();
    for (const [stage, minutes] of stagePlan) {
      const end = t + minutes * 60_000;
      sleep_stages.push({
        id: uid(10, sleep_stages.length + 1),
        ...owner,
        started_at: new Date(t).toISOString(),
        ended_at: new Date(end).toISOString(),
        duration_minutes: minutes,
        stage,
        created_at: iso,
      });
      t = end;
    }
  }

  const note_folders: NoteFolder[] = [{ id: uid(11, 1), name: 'Ideas', sort_order: 0, ...owner, ...stamps }];
  const notes: Note[] = [
    { id: uid(12, 1), title: 'Weekend plan', body: 'Hike in the morning, then visit the bookshop.', note_date: ymd(day(0)), folder_id: null, is_pinned: true, tags: [], attachments: [], ...owner, ...stamps },
    { id: uid(12, 2), title: 'App ideas', body: '- Habit streak widget\n- Budget alerts', note_date: ymd(day(-1)), folder_id: uid(11, 1), tags: [], attachments: [], ...owner, ...stamps },
  ];

  const user_app_settings = [
    {
      id: uid(13, 1),
      ...owner,
      settings: { theme: 'system', hasCompletedTour: true, hasCompletedOnboarding: true, privacyMode: false },
      ...stamps,
    },
  ];

  const screentime_daily_app_stats = [
    { id: uid(14, 1), ...owner, date: ymd(day(0)), app_name: 'VS Code', platform: 'linux', total_time_seconds: 5400, session_count: 3, ...stamps },
    { id: uid(14, 2), ...owner, date: ymd(day(0)), app_name: 'lifeOS', platform: 'mobile', total_time_seconds: 1800, session_count: 3, ...stamps },
    { id: uid(14, 3), ...owner, date: ymd(day(-1)), app_name: 'Chrome', platform: 'mobile', total_time_seconds: 2700, session_count: 3, ...stamps },
  ];

  return {
    tasks,
    task_lists,
    tags,
    habits,
    habit_logs,
    transactions,
    user_banks,
    calendar_events,
    inbody_scans,
    sleep_stages,
    notes,
    note_folders,
    user_app_settings,
    screentime_daily_app_stats,
  } as unknown as DemoTables;
}
