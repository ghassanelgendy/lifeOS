import type { PlanSchedule } from '../lib/planHabits';
// ========================
// Bio-Metrics (InBody Engine)
// ========================
export interface InBodyScan {
  id: string;
  date: string; // ISO-8601
  weight: number;
  skeletal_muscle_mass: number; // SMM
  body_fat_percent: number; // PBF
  visceral_fat_level: number;
  bmr_kcal: number;
  bmi: number;
  note?: string;
  created_at: string;
  updated_at: string;
}

// ========================
// Screentime Tracking
// ========================
export interface ScreentimeAppStat {
  id: string;
  user_id?: string | null;
  date: string; // YYYY-MM-DD
  source: string; // 'pc', 'mobile', 'web'
  device_id?: string | null;
  platform: string; // 'windows', 'android', 'ios', 'macos', 'linux'
  app_name: string;
  category?: string | null;
  category_confidence?: number;
  category_source?: string;
  process_path?: string | null;
  total_time_seconds: number;
  session_count: number;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
  last_active_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScreentimeWebsiteStat {
  id: string;
  user_id?: string | null;
  date: string; // YYYY-MM-DD
  source: string;
  device_id?: string | null;
  platform: string;
  domain: string;
  favicon_url?: string | null;
  total_time_seconds: number;
  session_count: number;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
  last_active_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScreentimeDailySummary {
  id: string;
  user_id?: string | null;
  date: string; // YYYY-MM-DD
  source: string;
  device_id?: string | null;
  platform: string;
  total_switches: number;
  total_apps: number;
  created_at: string;
  updated_at: string;
}

// ========================
// Sleep Analysis (iOS Health stages)
// ========================
export type SleepStageType = 'Core' | 'Deep' | 'REM' | 'Awake';

export interface SleepStage {
  id: string;
  user_id?: string | null;
  started_at: string;
  ended_at: string;
  duration_minutes: number;
  stage: SleepStageType;
  created_at: string;
}

export type PrayerName = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
export type PrayerStatus = 'Prayed' | 'Missed' | 'Skipped' | 'Late';

export interface PrayerHabit {
  id: string;
  user_id?: string | null;
  prayer_name: PrayerName;
  habit_id: string;
  default_time?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PrayerLog {
  id: string;
  user_id?: string | null;
  prayer_habit_id: string;
  date: string;
  status: PrayerStatus;
  prayed_at?: string | null;
  habit_log_id?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrayerNotificationSetting {
  id: string;
  user_id?: string | null;
  prayer_habit_id: string;
  enabled: boolean;
  offset_minutes: number;
  timezone: string;
  quiet_hours_start?: string | null;
  quiet_hours_end?: string | null;
  created_at: string;
  updated_at: string;
}



// ========================
// Calendar & Shifts
// ========================
export type EventType = 'Event' | 'Shift' | 'Deadline' | 'Reminder';
export type RecurrencePattern = 'none' | 'daily' | 'weekly' | 'monthly' | (string & {});

export interface CalendarEvent {
  id: string;
  user_id?: string;
  title: string;
  type: EventType;
  category?: string;
  start_time: string; // ISO-8601
  end_time: string; // ISO-8601
  all_day: boolean;
  color?: string; // Hex color for visual distinction
  description?: string;
  location?: string;
  link?: string;
  is_completed?: boolean;
  completed_at?: string;
  // Recurrence
  recurrence: RecurrencePattern;
  recurrence_end?: string; // ISO-8601 date when recurrence ends
  // For shifts specifically
  shift_person?: string; // e.g., "Ghassan"
  created_at: string;
  updated_at: string;
}

// ========================
// Notes
// ========================
export interface BrainDumpSuggestionTask {
  title: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  due?: string; // YYYY-MM-DD
  due_time?: string; // HH:mm
  suggested_list?: string;
  suggested_tag?: string;
  estimated_duration?: number;
  scheduling_reason?: string;
  is_completed?: boolean;
  task_id?: string;
}

export interface BrainDumpSuggestionHabit {
  title: string;
  frequency?: 'Daily' | 'Weekly';
  target_count?: number;
}

export interface BrainDumpSuggestionEvent {
  title: string;
  date?: string;
  time?: string;
  description?: string;
}

export interface BrainDumpAnalysis {
  summary?: string;
  insights?: string[];
  tasks?: BrainDumpSuggestionTask[];
  habits?: BrainDumpSuggestionHabit[];
  events?: BrainDumpSuggestionEvent[];
  projects_or_notes?: Array<{ title: string; content: string }>;
  clarity_score?: number;
  sentiment_or_mood?: string;
  analyzed_at?: string;
}

export interface MediaAttachment {
  id: string;
  url: string;
  name: string;
  size?: number;
  type?: string;
  created_at?: string;
}

export interface Note {
  id: string;
  user_id?: string | null;
  title: string;
  body: string;
  note_date: string;
  folder_id?: string | null;
  is_pinned?: boolean;
  is_brain_dump?: boolean;
  ai_analysis?: BrainDumpAnalysis | null;
  tags?: string[];
  attachments?: MediaAttachment[];
  is_shared?: boolean;
  shared_with?: string[];
  owner_email?: string;
  created_at: string;
  updated_at: string;
}

export interface NoteFolder {
  id: string;
  user_id?: string | null;
  name: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// ========================
// Task Lists (Categories)
// ========================
export interface TaskList {
  id: string;
  name: string;
  color: string; // Hex
  icon?: string; // Lucide icon name
  sort_order: number;
  is_default: boolean;
  is_shared?: boolean;
  shared_with?: string[];
  owner_email?: string;
  created_at: string;
  updated_at: string;
}

// ========================
// Tags
// ========================
export interface Tag {
  id: string;
  name: string;
  color: string; // Hex
  default_list_id?: string | null; // Optional mapping: when a tag is selected for a new task, auto-assign this list
  created_at: string;
}

// ========================
// Tasks
// ========================
export type TaskPriority = 'none' | 'low' | 'medium' | 'high';
export type TaskRecurrence = 'none' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type TaskRecurrenceEndType = 'never' | 'on_date' | 'after_count';

export interface Task {
  id: string;
  user_id?: string;
  title: string;
  description?: string | null;
  is_completed: boolean;
  is_wont_do?: boolean;
  points_value?: number;
  completed_at?: string | null; // ISO-8601
  priority: TaskPriority;
  due_date?: string; // ISO-8601
  due_time?: string; // HH:mm format
  duration_minutes?: number | null;
  focus_time_seconds?: number;
  reminders_enabled?: boolean;
  reminder?: string; // ISO-8601
  /** Optional link/URL for the task */
  url?: string | null;
  /** Mark as urgent (e.g. for alarm) */
  is_urgent?: boolean;
  /** Starred/flagged */
  is_flagged?: boolean;
  /** Early reminder offset in minutes before due time */
  early_reminder_minutes?: number | null;
  /** Location for the task */
  location?: string | null;
  /** Remind when messaging (contextual) */
  when_messaging?: boolean;
  // Organization
  list_id?: string | null; // FK to TaskList
  project_id?: string | null; // Legacy/filter alias for list_id
  tag_ids: string[]; // Array of Tag IDs
  // Recurrence
  recurrence: TaskRecurrence;
  recurrence_interval?: number; // e.g., every 2 weeks
  recurrence_days?: number[]; // 0-6 for weekly (Sun-Sat)
  recurrence_end?: string; // ISO-8601
  recurrence_end_type?: TaskRecurrenceEndType;
  recurrence_count?: number;
  // Subtasks
  parent_id?: string | null; // FK to parent Task (for subtasks)
  subtask_order?: number;
  subtasks?: Array<{ id: string; title?: string; is_completed: boolean }>;
  // Integrations
  calendar_event_id?: string | null;
  calendar_source_key?: string | null;
  source_note_id?: string | null;

  ios_reminders_enabled?: boolean;
  ios_reminder_id?: string | null;
  ios_reminder_list?: string | null;
  ios_reminder_updated_at?: string | null;
  attachments?: MediaAttachment[];
  // Timestamps
  created_at: string;
  updated_at: string;
}

// For creating tasks with subtasks
export interface TaskWithSubtasks extends Task {
  subtasks: Task[];
}

// ========================
// Habits
// ========================
export type HabitFrequency = 'Daily' | 'Weekly';
export type HabitType = 'standard' | 'detox';
export type DetoxMode = 'linear' | 'exponential' | 'incremental';

export interface Habit {
  id: string;
  user_id?: string;
  /** Set on plan habits only (gym, meals, fasting): the dates they are due. */
  plan_schedule?: PlanSchedule | null;
  title: string;
  description?: string;
  habit_type?: HabitType;
  points_value?: number;
  frequency: HabitFrequency;
  target_count: number; // e.g., 1 (once a day), 4 (4 times a week)
  detox_mode?: DetoxMode | null;
  detox_start_target?: number | null;
  detox_step?: number | null;
  color: string; // Hex code
  icon?: string; // Lucide icon name
  time?: string | null; // Optional time of day (HH:mm format)
  show_in_tasks?: boolean; // If true, appears in tasks list
  week_days?: number[] | null; // Weekly schedule days (0-6 Sun-Sat)
  adherence_weight: number;
  is_archived: boolean;
  notify_enabled: boolean;   // If true, push reminders are sent for this habit
  notify_time?: string | null; // Manual override time for reminders (HH:mm)
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  habit_id: string;
  user_id?: string;
  date: string; // ISO-8601 date only (YYYY-MM-DD)
  completed: boolean;
  skipped?: boolean;
  note?: string;
  source?: string;
  completed_at?: string; // when it was marked complete (no created_at in DB)
}

// ========================
// Financial
// ========================
export type TransactionType = 'income' | 'expense';
export type TransactionCategory =
  | 'salary' | 'freelance' | 'investment' | 'other_income'
  | 'food' | 'transport' | 'utilities' | 'entertainment' | 'health' | 'education' | 'shopping' | 'ipn' | 'other_expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  description?: string; // Details
  date: string; // ISO-8601
  time?: string; // HH:mm or HH:mm:ss
  is_recurring: boolean;
  bank?: string;
  transaction_type?: string; // e.g. IPN Transfer
  entity?: string;
  direction?: 'In' | 'Out';
  account?: string; // e.g. ***50
  reference?: string;
  source?: string;
  processing_notes?: string;
  statement_verified?: boolean;
  sender?: string;
  original_message?: string | null;
  raw_sms?: string | null;
  created_at: string;
  updated_at: string;
  // Derived on read by lib/finance/ledger.ts; never stored.
  /** Transaction fee charged on top of `amount` for money that left, from the user's fee rules. */
  fee?: number;
  /** Money moving between the user's own accounts: not income and not spending. */
  is_self_transfer?: boolean;
  /** The other side of that transfer, when its message was captured too. */
  transfer_partner_id?: string;
  /** A card bill reminder, declined SMS, or paired reversal excluded from totals. */
  is_notice?: boolean;
  /** Why a row is excluded from totals as voided (declined SMS or paired reversal). */
  void_reason?: 'declined' | 'reversed';
  /** `bank|digits` of the account this belongs to, after linked cards are folded in. */
  account_key?: string;
}

export interface UserBank {
  id: string;
  user_id?: string | null;
  name: string;
  /** Card / account numbers registered in Settings, stored as "****dddd". */
  accounts?: string[];
  created_at: string;
}


// Investments: isolated from regular transactions (Thndr, Fawry)
export interface InvestmentAccount {
  id: string;
  user_id?: string | null;
  name: string;
  created_at: string;
}

export interface InvestmentTransaction {
  id: string;
  user_id?: string | null;
  account_id: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  description?: string;
  date: string;
  time?: string;
  is_recurring: boolean;
  entity?: string;
  direction?: 'In' | 'Out';
  transaction_type?: string;
  created_at: string;
  updated_at: string;
}

// ========================
// App Settings
// ========================
export interface AppSettings {
  id: string;
  theme: 'dark' | 'light';
  privacy_mode: boolean;
  currency: string;
  locale: string;
  notifications_enabled: boolean;
  updated_at: string;
}

// ========================
// Utility Types
// ========================
export type CreateInput<T> = Omit<T, 'id' | 'created_at' | 'updated_at'>;
export type UpdateInput<T> = Partial<Omit<T, 'id' | 'created_at' | 'updated_at'>>;

// ========================
// Points System
// ========================
export interface PointTransaction {
  id: string;
  user_id: string;
  amount: number;
  description: string;
  reference_type?: string | null;
  reference_id?: string | null;
  created_at: string;
}

export interface CustomReward {
  id: string;
  user_id: string;
  title: string;
  cost: number;
  icon?: string | null;
  created_at: string;
}


// ========================
// Qadaa Prayers Backlog
// ========================
export type QadaaMadhab = 'shafii' | 'maliki' | 'hanbali' | 'hanafi' | 'custom';
export type QadaaCalculationBasis = 'actual_age' | 'jumhur_15' | 'madhab_minimum' | 'custom_date';

export interface QadaaSettings {
  id: string;
  user_id: string;
  madhab: QadaaMadhab;
  calculation_basis: QadaaCalculationBasis;
  birth_date?: string | null;
  takleef_age: number;
  current_age: number;
  is_lunar_calendar: boolean;
  include_witr: boolean;
  target_fajr: number;
  target_dhuhr: number;
  target_asr: number;
  target_maghrib: number;
  target_isha: number;
  target_witr: number;
  daily_target_prayers: number;
  auto_push_tasks?: boolean;
  auto_sync_habit?: boolean;
  task_offset_minutes?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface QadaaLog {
  id: string;
  user_id: string;
  date: string;
  fajr_count: number;
  dhuhr_count: number;
  asr_count: number;
  maghrib_count: number;
  isha_count: number;
  witr_count: number;
  created_at: string;
  updated_at: string;
}
