import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Calendar as CalendarIcon, Check, Edit2, ChevronRight, ChevronDown, Star, CalendarDays, CheckCircle2, Flag, Tag as TagIcon, Repeat, ListTodo, Trash2, Clock, Sun, ArrowRight, CircleSlash2, ArrowUpDown, Mic, Users, Copy, Wand2, Sparkles, Columns3, Search, X, CheckSquare, FolderInput } from 'lucide-react';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { format, isToday, isTomorrow, isPast, addDays, addHours, addWeeks, addMonths, addYears } from 'date-fns';
import { Flame } from 'lucide-react';
import { formatTime12h } from '../lib/utils';
import { cn } from '../components/ui/cn';
import { useUIStore } from '../stores/useUIStore';
import { askAI, extractJSON } from '../lib/ai';
import { useTasks, useTaskLists, useTags, useTodayTasks, useUpcomingTasks, useWeekTasks, useCompletedTasks, useOverdueTasks, useCreateTask, useUpdateTask, useToggleTask, useDeleteTask, useBatchDeleteTasks, useCreateTaskList, useUpdateTaskList, useDeleteTaskList, useCreateTag, useUpdateTag, useDeleteTag, useConvertTaskToHabit, useTaskWithSubtasks, useCreateSubtask } from '../hooks/useTasks';
import { useHabits, useTodayHabitLogs, useLogHabit } from '../hooks/useHabits';
import { useUpdateCalendarEvent, useCalendarEvents } from '../hooks/useCalendar';
import { useSleepMetrics } from '../hooks/useSleep';
import { useHaptics } from '../hooks/useHaptics';
import { distributeTasksAcrossAwakeSlots, estimateTaskDuration, findConflictFreeSlotOnDate, type SmartTimeSlot } from '../lib/smartTaskScheduler';
import { AddButton, Modal, DetailsSheet, Button, Input, Select, ConfirmSheet, Spinner } from '../components/ui';
import { ShareModal } from '../components/collaboration/ShareModal';
import { TaskSimilarityMergeModal } from '../components/TaskSimilarityMergeModal';
import { analyzeTaskSimilarityWithAI, type TaskSimilarityMatch } from '../lib/taskSimilarityAnalyzer';

import { TaskDetailsContent, type TaskDetailsFormState } from '../components/TaskDetailsContent';
import { MarqueeTitle } from '../components/ui/MarqueeTitle';
import { SwipeableRow } from '../components/SwipeableRow';
import { parseTaskInput, type SuggestionTrigger, toDateString } from '../lib/taskInputSuggestions';
import { listIdFromTagIds } from '../lib/listIdFromTagIds';
import { useBackLayer } from '../lib/backStack';
import type { Task, Tag, TaskList, CreateInput, TaskPriority, TaskRecurrence, TaskRecurrenceEndType, CalendarEvent } from '../types/schema';

const PRIORITY_CONFIG: Record<TaskPriority, { color: string; icon: typeof Flag; label: string }> = {
  high: { color: 'text-red-500', icon: Flag, label: 'High' },
  medium: { color: 'text-amber-500', icon: Flag, label: 'Medium' },
  low: { color: 'text-blue-500', icon: Flag, label: 'Low' },
  none: { color: 'text-muted-foreground', icon: Flag, label: 'None' },
};

const RECURRENCE_OPTIONS: { value: TaskRecurrence; label: string }[] = [
  { value: 'none', label: 'No repeat' },
  { value: 'hourly', label: 'Hourly' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

const RECURRENCE_END_OPTIONS: { value: TaskRecurrenceEndType; label: string }[] = [
  { value: 'never', label: 'Never' },
  { value: 'on_date', label: 'On date' },
  { value: 'after_count', label: 'After occurrences' },
];

const WEEKDAY_OPTIONS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
];

const isHabitTaskId = (id: unknown): boolean => typeof id === 'string' && id.startsWith('habit-');

// Build a Date from due_date + due_time (DB may return due_time as "14:30:00"; avoid "T14:30:00:00")
function parseDueDateTime(dateStr: unknown, timeStr: unknown): Date {
  try {
    const rawDate = typeof dateStr === 'string' ? dateStr : (dateStr instanceof Date ? dateStr.toISOString() : '');
    const datePart = rawDate ? rawDate.split('T')[0] : '';
    const rawTime = typeof timeStr === 'string' ? timeStr : '';
    const timePart = rawTime && /^\d{1,2}:\d{2}(:\d{2})?$/.test(rawTime)
      ? (rawTime.length === 5 ? `${rawTime}:00` : rawTime)
      : '00:00:00';
    const d = datePart ? new Date(`${datePart}T${timePart}`) : new Date();
    return Number.isNaN(d.getTime()) ? new Date() : d;
  } catch {
    return new Date();
  }
}

// Schedules a batch of tasks into open slots, but pins any task whose title names an
// explicit date (e.g. "Meeting with Servixa — 10/9") to that date instead of letting the
// free-slot distributor drop it wherever happens to be open next. Pinned reservations are
// fed back in as obstacles for the remaining free tasks so nothing double-books.
function scheduleRespectingTitleDates(
  tasksToSchedule: Task[],
  estimatedDurations: number[],
  baseExistingTasks: Task[],
  calendarEvents: CalendarEvent[],
  wakeHour: number,
  bedHour: number,
  horizonDays: number,
): SmartTimeSlot[] {
  const explicitDates = tasksToSchedule.map((t) => parseTaskInput(t.title).date);
  const pinnedIndices: number[] = [];
  const freeIndices: number[] = [];
  explicitDates.forEach((d, i) => (d ? pinnedIndices.push(i) : freeIndices.push(i)));

  const slots: SmartTimeSlot[] = new Array(tasksToSchedule.length);
  const reservations: Task[] = [];

  for (const i of pinnedIndices) {
    const dateStr = explicitDates[i]!;
    const duration = estimatedDurations[i];
    const slot = findConflictFreeSlotOnDate(dateStr, duration, {
      avgWakeHour: wakeHour,
      avgBedHour: bedHour,
      existingTasks: [...baseExistingTasks, ...reservations],
      calendarEvents,
    });
    slots[i] = slot;
    reservations.push({
      ...tasksToSchedule[i],
      due_date: slot.dueDate,
      due_time: slot.dueTime,
      duration_minutes: duration,
    });
  }

  if (freeIndices.length > 0) {
    const freeDurations = freeIndices.map((i) => estimatedDurations[i]);
    const freeSlots = distributeTasksAcrossAwakeSlots(
      freeIndices.length,
      {
        avgWakeHour: wakeHour,
        avgBedHour: bedHour,
        existingTasks: [...baseExistingTasks, ...reservations],
        calendarEvents,
      },
      { horizonDays, estimatedDurations: freeDurations }
    );
    freeIndices.forEach((taskIdx, j) => {
      slots[taskIdx] = freeSlots[j];
    });
  }

  return slots;
}

type ViewType = 'all' | 'today' | 'week' | 'upcoming' | 'completed' | 'wontdo' | 'list' | 'tag';

interface SmartListConfig {
  id: string;
  label: string;
  icon: React.ElementType;
  viewType: ViewType;
  getCount: (...args: any[]) => number; // Flexible argument types
  colorClass: string;
}

// Define the order and properties of smart lists
const SMART_LISTS: SmartListConfig[] = [
  { id: 'today', label: 'Today', icon: Star, viewType: 'today', getCount: (todayTasks: Task[], overdueTasks: Task[]) => todayTasks.length + overdueTasks.length, colorClass: "bg-blue-500/20 text-blue-700 dark:text-blue-400" },
  { id: 'week', label: 'This Week', icon: CalendarIcon, viewType: 'week', getCount: (weekTasks: Task[]) => weekTasks.length, colorClass: "bg-purple-500/20 text-purple-500" },
  { id: 'upcoming', label: 'Upcoming', icon: CalendarDays, viewType: 'upcoming', getCount: (upcomingTasks: Task[]) => upcomingTasks.length, colorClass: "bg-secondary text-foreground" },
  { id: 'all', label: 'All Tasks', icon: ListTodo, viewType: 'all', getCount: (allTasks: Task[]) => allTasks.filter(t => !t.is_completed).length, colorClass: "bg-secondary text-foreground" },
  { id: 'completed', label: 'Completed', icon: CheckCircle2, viewType: 'completed', getCount: (allTasks: Task[]) => allTasks.filter((task) => task.is_completed && !(task.is_wont_do ?? ((task.description || '').includes(WONT_DO_MARKER)))).length, colorClass: "bg-secondary text-foreground" },
  { id: 'wontdo', label: "Won't Do", icon: CircleSlash2, viewType: 'wontdo', getCount: (allTasks: Task[]) => allTasks.filter((task) => task.is_completed && (task.is_wont_do ?? ((task.description || '').includes(WONT_DO_MARKER)))).length, colorClass: "bg-zinc-500/20 text-zinc-300" },
];
const SMART_LIST_IDS = new Set(SMART_LISTS.map((l) => l.id));
const WONT_DO_MARKER = '[WONT_DO]';

type TaskSortMode = 'smart' | 'due' | 'priority' | 'alpha' | 'created';

const TASK_SORT_OPTIONS: { value: TaskSortMode; label: string }[] = [
  { value: 'smart', label: 'Smart' },
  { value: 'due', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'alpha', label: 'A-Z' },
  { value: 'created', label: 'Newest' },
];

export default function Tasks() {
  const queryClient = useQueryClient();
  const haptic = useHaptics();
  const { data: allTasks = [] } = useTasks();
  const { data: taskLists = [] } = useTaskLists();
  const { data: tags = [] } = useTags();
  const { data: todayTasks = [] } = useTodayTasks();
  const { data: upcomingTasks = [] } = useUpcomingTasks(7);
  const { data: weekTasks = [] } = useWeekTasks();
  const { data: completedTasks = [] } = useCompletedTasks();
  const { data: overdueTasks = [] } = useOverdueTasks();
  const { data: calendarEvents = [] } = useCalendarEvents();
  const { avgSleepMinutes, avgBedtimeMinutes } = useSleepMetrics(7);

  // Get habits that should be shown in tasks
  const { data: allHabits = [] } = useHabits();
  const { data: todayHabitLogs = [] } = useTodayHabitLogs();
  const logHabit = useLogHabit();
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');

  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const updateCalendarEvent = useUpdateCalendarEvent();
  const toggleTask = useToggleTask();
  const deleteTask = useDeleteTask();
  const batchDeleteTasks = useBatchDeleteTasks();
  const createTaskList = useCreateTaskList();
  const updateTaskList = useUpdateTaskList();
  const deleteTaskList = useDeleteTaskList();
  const createTag = useCreateTag();
  const updateTag = useUpdateTag();
  const deleteTag = useDeleteTag();
  useConvertTaskToHabit(); // available for future use
  const createSubtask = useCreateSubtask();

  const defaultTaskView = useUIStore((s) => s.defaultTaskView);
  const defaultTaskListId = useUIStore((s) => s.defaultTaskListId);
  const aiEnabled = useUIStore((s) => s.aiEnabled);
  const [activeView, setActiveView] = useState<ViewType>('today');
  const [displayMode, setDisplayMode] = useState<'list' | 'board' | 'gantt'>('list');
  const [isParsing, setIsParsing] = useState(false);
  const [taskSort, setTaskSort] = useState<TaskSortMode>('smart');
  const [sortFeedback, setSortFeedback] = useState<string | null>(null);
  const sortFeedbackTimeoutRef = useRef<number | null>(null);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [activeTagId, setActiveTagId] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const { data: selectedTaskWithSubtasks } = useTaskWithSubtasks(selectedTask?.id || '');
  const subtasks = selectedTaskWithSubtasks?.subtasks || [];
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDate, setNewTaskDate] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('');
  const [newTaskDurationMinutes, setNewTaskDurationMinutes] = useState(45);
  const [suggestedTimeLabel, setSuggestedTimeLabel] = useState<string | null>(null);
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('none');
  const [newTaskTagIds, setNewTaskTagIds] = useState<string[]>([]);
  const [newTaskListId, setNewTaskListId] = useState<string | null>(null); // from ~ list suggestion
  const [newTaskRecurrence, setNewTaskRecurrence] = useState<TaskRecurrence>('none');
  const [newTaskRecurrenceInterval, setNewTaskRecurrenceInterval] = useState(1);
  const [newTaskRecurrenceEndType, setNewTaskRecurrenceEndType] = useState<TaskRecurrenceEndType>('never');
  const [newTaskRecurrenceEnd, setNewTaskRecurrenceEnd] = useState('');
  const [newTaskRecurrenceCount, setNewTaskRecurrenceCount] = useState(5);
  const [newTaskRecurrenceDays, setNewTaskRecurrenceDays] = useState<number[]>([]);
  const [newTaskRemindersEnabled, setNewTaskRemindersEnabled] = useState(false);
  const [newTaskEarlyReminderMinutes, setNewTaskEarlyReminderMinutes] = useState<number | null>(null);
  const [parseHints, setParseHints] = useState<string[]>([]);
  const [showAdvancedCreate, setShowAdvancedCreate] = useState(false);
  const [suggestionTrigger, setSuggestionTrigger] = useState<SuggestionTrigger>(null);
  const [suggestionQuery, setSuggestionQuery] = useState('');
  const [isTagSelectorOpen, setIsTagSelectorOpen] = useState(false);
  const [showListsSidebar, setShowListsSidebar] = useState(() => window.innerWidth >= 768);
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [isTagModalOpen, setIsTagModalOpen] = useState(false);
  const [activeListActionsId, setActiveListActionsId] = useState<string | null>(null);
  const [activeTagActionsId, setActiveTagActionsId] = useState<string | null>(null);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [listToDeleteId, setListToDeleteId] = useState<string | null>(null);
  const [tagToDeleteId, setTagToDeleteId] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(false);
  const [showWontDo, setShowWontDo] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  // Android system back: leave selection mode, close the lists drawer (an overlay below 768px only).
  useBackLayer(isSelectionMode, () => {
    setIsSelectionMode(false);
    setSelectedTaskIds(new Set());
  });
  useBackLayer(showListsSidebar && window.innerWidth < 768, () => setShowListsSidebar(false));
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [isBatchMoveOpen, setIsBatchMoveOpen] = useState(false);
  const [isBatchTagOpen, setIsBatchTagOpen] = useState(false);
  const [isBatchDeleteConfirmOpen, setIsBatchDeleteConfirmOpen] = useState(false);
  const listLongPressTimer = useRef<number | null>(null);
  const tagLongPressTimer = useRef<number | null>(null);

  // New state for displaying highlighted date/time
  const [highlightedDate, setHighlightedDate] = useState<string | undefined>(undefined);
  const [highlightedTime, setHighlightedTime] = useState<string | undefined>(undefined);

  // Task Similarity & Deduplication State
  const [similarityModalOpen, setSimilarityModalOpen] = useState(false);
  const [similarityMatches, setSimilarityMatches] = useState<TaskSimilarityMatch[]>([]);
  const [pendingDraftTaskPayload, setPendingDraftTaskPayload] = useState<CreateInput<Task> | null>(null);
  const [_isCheckingSimilarity, setIsCheckingSimilarity] = useState(false);

  // Smart Unscheduled Tasks Scheduler State
  const [isSmartScheduleModalOpen, setIsSmartScheduleModalOpen] = useState(false);
  const [smartScheduleMode, setSmartScheduleMode] = useState<'unscheduled' | 'reorganize' | 'selected'>('unscheduled');
  const [smartScheduleHorizon, setSmartScheduleHorizon] = useState<'week' | 'month'>('week');
  const [isSmartScheduling, setIsSmartScheduling] = useState(false);
  const [smartSchedulePlan, setSmartSchedulePlan] = useState<Array<{
    task: Task;
    dueDate: string;
    dueTime: string;
    durationMinutes: number;
    label: string;
    conflictFree: boolean;
  }>>([]);

  const TAGS_VISIBLE_COLLAPSED = 4;
  const tagsToShow = tagsExpanded || tags.length <= TAGS_VISIBLE_COLLAPSED
    ? tags
    : tags.slice(0, TAGS_VISIBLE_COLLAPSED);
  const hiddenTagsCount = tags.length - tagsToShow.length;

  const quickAddRef = useRef<HTMLInputElement>(null);
  const mainContentRef = useRef<HTMLDivElement>(null);
  const taskListRef = useRef<HTMLDivElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const notificationHandled = useRef<string | null>(null);
  const isTouchDevice = typeof window !== 'undefined' && (('ontouchstart' in window) || navigator.maxTouchPoints > 0);

  // Apply default Tasks view when opening the page (and after persist rehydration on mobile)
  const effectiveDefaultView = defaultTaskView ?? defaultTaskListId ?? null;
  useEffect(() => {
    if (effectiveDefaultView == null || effectiveDefaultView === '') return;
    if (SMART_LIST_IDS.has(effectiveDefaultView)) {
      setActiveView(effectiveDefaultView as ViewType);
      setActiveListId(null);
      setActiveTagId(null);
    } else {
      setActiveView('list');
      setActiveListId(effectiveDefaultView);
      setActiveTagId(null);
    }
  }, [effectiveDefaultView]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = !!target && (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      );
      if (isTyping) return;

      if (e.key === '1') {
        e.preventDefault();
        setActiveView('today');
        setActiveListId(null);
        setActiveTagId(null);
        return;
      }

      if (e.key === '2') {
        e.preventDefault();
        setActiveView('week');
        setActiveListId(null);
        setActiveTagId(null);
        return;
      }

      if (e.key === '3') {
        e.preventDefault();
        setActiveView('upcoming');
        setActiveListId(null);
        setActiveTagId(null);
        return;
      }

      if (e.key === '4') {
        e.preventDefault();
        setActiveView('all');
        setActiveListId(null);
        setActiveTagId(null);
        return;
      }

      // '?' (shift + /) opens the shortcuts reference panel
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('lifeos:openKeyboardShortcuts'));
        return;
      }

      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleOpenNewTaskSheet();
        return;
      }

      if (e.key.toLowerCase() === 'q') {
        e.preventDefault();
        setIsAddingTask((v) => !v);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setIsAddingTask(true);
        requestAnimationFrame(() => quickAddRef.current?.focus());
        return;
      }

      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        setTaskSort((prev) => {
          const idx = TASK_SORT_OPTIONS.findIndex((o) => o.value === prev);
          const next = TASK_SORT_OPTIONS[(idx + 1) % TASK_SORT_OPTIONS.length].value;
          const label = TASK_SORT_OPTIONS.find((o) => o.value === next)?.label ?? next;
          setSortFeedback(`Sorted by: ${label}`);
          if (sortFeedbackTimeoutRef.current != null) window.clearTimeout(sortFeedbackTimeoutRef.current);
          sortFeedbackTimeoutRef.current = window.setTimeout(() => setSortFeedback(null), 1600);
          return next;
        });
        return;
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clean up any pending sort feedback timeout on unmount.
  useEffect(() => {
    return () => {
      if (sortFeedbackTimeoutRef.current != null) window.clearTimeout(sortFeedbackTimeoutRef.current);
    };
  }, []);

  // When quick-add opens, force focus so Enter submits immediately.
  useEffect(() => {
    if (!isAddingTask) return;
    requestAnimationFrame(() => quickAddRef.current?.focus());
  }, [isAddingTask]);

  // Smart task input: parse time (12:00), date (wed, tmrw, 15 June), ~ lists, ! priority, # tags.
  // Date/time are applied while typing; shortcut text is stripped only when adding the task.
  const handleQuickAddTitleChange = (rawTitle: string) => {
    const parsed = parseTaskInput(rawTitle);
    setNewTaskTitle(rawTitle);

    // Set the actual date/time for task creation
    setNewTaskDate(parsed.date || '');
    setNewTaskTime(parsed.time || '');
    if (parsed.time) {
      setNewTaskRemindersEnabled(true);
      if (newTaskEarlyReminderMinutes === null) {
        setNewTaskEarlyReminderMinutes(0);
      }
    } else {
      setNewTaskRemindersEnabled(false);
    }

    // AUTO-ASSIGN PRIORITY
    if (parsed.priority) {
      setNewTaskPriority(parsed.priority);
    } else {
      setNewTaskPriority('none'); // Reset if no priority detected
    }

    // Inline tags/lists/reminders
    const normalize = (s: string) => s.trim().toLowerCase();
    const listTokenNames = parsed.detectedTokens
      .filter((t) => t.type === 'list')
      .map((t) => t.text.replace(/^[\s]*~\s*/, '').trim().replace(/[.,!?;:]+$/g, ''))
      .filter(Boolean);
    const tagTokenNames = parsed.detectedTokens
      .filter((t) => t.type === 'tag')
      .map((t) => t.text.replace(/^[\s]*#\s*/, '').trim().replace(/[.,!?;:]+$/g, ''))
      .filter(Boolean);

    const matchedListIds = listTokenNames
      .map((name) => taskLists.find((l) => normalize(l.name) === normalize(name))?.id)
      .filter((id): id is string => !!id);
    const resolvedListId = matchedListIds.length ? matchedListIds[matchedListIds.length - 1] : null;

    const matchedTagIdsOrdered: string[] = [];
    const seenTagIds = new Set<string>();
    for (const name of tagTokenNames) {
      const id = tags.find((t) => normalize(t.name) === normalize(name))?.id;
      if (id && !seenTagIds.has(id)) {
        seenTagIds.add(id);
        matchedTagIdsOrdered.push(id);
      }
    }

    const hasTagTokens = tagTokenNames.length > 0;
    const hasListTokens = listTokenNames.length > 0;
    if (hasListTokens) setNewTaskListId(resolvedListId);
    if (hasTagTokens) {
      setNewTaskTagIds(matchedTagIdsOrdered);
      if (!hasListTokens) {
        const lid = listIdFromTagIds(matchedTagIdsOrdered, tags);
        if (lid) setNewTaskListId(lid);
      }
    }

    const hasReminderToken = parsed.detectedTokens.some((t) => t.type === 'reminder');
    if (hasReminderToken) {
      if (parsed.reminderOffsetMinutes != null) {
        setNewTaskRemindersEnabled(true);
        setNewTaskEarlyReminderMinutes(parsed.reminderOffsetMinutes);
      } else {
        // Unsupported/ambiguous offset: don't schedule reminders.
        setNewTaskRemindersEnabled(false);
        setNewTaskEarlyReminderMinutes(null);
      }
    }

    const unknownListNames = Array.from(
      new Set(listTokenNames.filter((name) => !taskLists.some((l) => normalize(l.name) === normalize(name))))
    );
    const unknownTagNames = Array.from(
      new Set(tagTokenNames.filter((name) => !tags.some((t) => normalize(t.name) === normalize(name))))
    );
    const nextHints: string[] = [
      ...(parsed.hints ?? []),
      ...unknownListNames.map((n) => `Unknown list: ${n}`),
      ...unknownTagNames.map((n) => `Unknown tag: ${n}`),
    ];
    setParseHints(nextHints);

    // Set highlighted date/time for visual feedback
    if (parsed.date) {
      const d = new Date(parsed.date);
      if (isToday(d)) setHighlightedDate('Today');
      else if (isTomorrow(d)) setHighlightedDate('Tomorrow');
      else setHighlightedDate(format(d, 'MMM d'));
    } else {
      setHighlightedDate(undefined);
    }
    setHighlightedTime(parsed.time);


    // Keep picker trigger active so users can choose via inline shortcuts (~, !, #).
    setSuggestionTrigger(parsed.trigger);
    setSuggestionQuery((parsed.triggerQuery || '').trim());

    // Inline priority query (!1, !2, !3, !4, !high, ...)
    if (parsed.trigger === 'priority' && parsed.triggerQuery) {
      const q = parsed.triggerQuery.toLowerCase();
      if (q === '1' || q.startsWith('h')) setNewTaskPriority('high');
      else if (q === '2' || q.startsWith('m')) setNewTaskPriority('medium');
      else if (q === '3' || q.startsWith('l')) setNewTaskPriority('low');
      else if (q === '4' || q.startsWith('n')) setNewTaskPriority('none');
    }
  };

  const stripTriggerFromTitle = () => {
    setNewTaskTitle((t) => t.replace(/\s*(~|!|#)\s*[^\s]*$/, '').trim());
    setSuggestionTrigger(null);
    setSuggestionQuery('');
    setParseHints([]);
  };

  const recurrencePreview = useMemo(() => {
    if (newTaskRecurrence === 'none') return [] as string[];
    const rawTime = newTaskTime || '00:00';
    const timePart = /^\d{1,2}:\d{2}(:\d{2})?$/.test(rawTime) ? (rawTime.length === 5 ? `${rawTime}:00` : rawTime) : '00:00:00';
    const baseDate = newTaskDate ? new Date(`${newTaskDate}T${timePart}`) : new Date();
    if (Number.isNaN(baseDate.getTime())) return [] as string[];
    const interval = Math.max(1, newTaskRecurrenceInterval || 1);
    const items: Date[] = [];
    let cursor = new Date(baseDate);
    const maxItems = 3;

    for (let i = 0; i < maxItems * 4 && items.length < maxItems; i++) {
      if (newTaskRecurrence === 'hourly') {
        cursor = addHours(cursor, interval);
        items.push(new Date(cursor));
        continue;
      }
      if (newTaskRecurrence === 'daily') {
        cursor = addDays(cursor, interval);
        items.push(new Date(cursor));
        continue;
      }
      if (newTaskRecurrence === 'weekly') {
        if (newTaskRecurrenceDays.length === 0) {
          cursor = addWeeks(cursor, interval);
          items.push(new Date(cursor));
          continue;
        }
        const sorted = [...newTaskRecurrenceDays].sort((a, b) => a - b);
        const currentDow = cursor.getDay();
        const nextSameWeek = sorted.find((d) => d > currentDow);
        if (nextSameWeek != null) {
          cursor = addDays(cursor, nextSameWeek - currentDow);
        } else {
          cursor = addDays(cursor, (7 * interval) - (currentDow - sorted[0]));
        }
        items.push(new Date(cursor));
        continue;
      }
      if (newTaskRecurrence === 'monthly') {
        cursor = addMonths(cursor, interval);
        items.push(new Date(cursor));
        continue;
      }
      if (newTaskRecurrence === 'yearly') {
        cursor = addYears(cursor, interval);
        items.push(new Date(cursor));
      }
    }

    return items
      .filter((d) => !Number.isNaN(d.getTime()))
      .map((d) => format(d, newTaskRecurrence === 'hourly' ? 'MMM d, h:mm a' : 'EEE, MMM d'));
  }, [
    newTaskRecurrence,
    newTaskDate,
    newTaskTime,
    newTaskRecurrenceInterval,
    newTaskRecurrenceDays,
  ]);

  // Handle notification quick actions (Mark as done / Postpone 1 Hour)
  useEffect(() => {
    const taskId = searchParams.get('taskId');
    const action = searchParams.get('notification');
    if (!taskId || !action || (action !== 'done' && action !== 'postpone')) return;
    const key = `${taskId}:${action}`;
    if (notificationHandled.current === key) return;
    notificationHandled.current = key;

    const clearParams = () => {
      notificationHandled.current = null;
      setSearchParams((p) => {
        p.delete('taskId');
        p.delete('notification');
        return p;
      });
    };

    if (action === 'done') {
      toggleTask.mutate(taskId, { onSettled: clearParams });
      return;
    }

    if (action === 'postpone') {
      const task = allTasks.find((t) => t.id === taskId);
      if (!task) {
        clearParams();
        return;
      }
      const dueDate = parseDueDateTime(task.due_date, task.due_time);
      const next = addHours(dueDate, 1);
      updateTask.mutate(
        {
          id: taskId,
          data: {
            due_date: next.toISOString().split('T')[0],
            due_time: format(next, 'HH:mm'),
          },
        },
        { onSettled: clearParams }
      );
    }
  }, [searchParams, setSearchParams, toggleTask, updateTask, allTasks]);

  // Listen for header quick add & voice trigger events
  useEffect(() => {
    const quickadd = searchParams.get('quickadd');
    const initialTitle = searchParams.get('title');
    if (quickadd === 'true') {
      setIsAddingTask(true);
      if (initialTitle) {
        setNewTaskTitle(initialTitle);
      }
      setTimeout(() => quickAddRef.current?.focus(), 100);
    }

    const handleAddTaskEvent = () => {
      setIsAddingTask(true);
      setTimeout(() => quickAddRef.current?.focus(), 100);
    };

    const handleVoiceAddTaskEvent = (e: Event) => {
      const customEv = e as CustomEvent<{ text: string }>;
      setIsAddingTask(true);
      if (customEv.detail?.text) {
        setNewTaskTitle((prev) => (prev ? `${prev} ${customEv.detail.text}` : customEv.detail.text));
      }
      setTimeout(() => quickAddRef.current?.focus(), 100);
    };

    window.addEventListener('app-trigger-add-task', handleAddTaskEvent);
    window.addEventListener('app-trigger-voice-add-task', handleVoiceAddTaskEvent);
    return () => {
      window.removeEventListener('app-trigger-add-task', handleAddTaskEvent);
      window.removeEventListener('app-trigger-voice-add-task', handleVoiceAddTaskEvent);
    };
  }, [searchParams]);

  // Swipe from left edge to open lists sidebar (mobile)
  useEffect(() => {
    const main = mainContentRef.current;
    if (!main) return;
    const EDGE = 24;
    const THRESHOLD = 50;
    let startX = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (window.innerWidth >= 768) return;
      // Block sidebar if a 3D touch context menu is currently open
      if (document.querySelector('[data-context-menu-container="true"]')) {
        startX = -1;
        return;
      }
      if (e.touches[0].clientX < EDGE) startX = e.touches[0].clientX;
      else startX = -1;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (window.innerWidth >= 768 || startX < 0) return;
      if (document.querySelector('[data-context-menu-container="true"]')) {
        startX = -1;
        return;
      }
      const dx = e.touches[0].clientX - startX;
      if (dx > THRESHOLD) {
        setShowListsSidebar(true);
        startX = -1;
      }
    };

    const onTouchEnd = () => { startX = -1; };

    main.addEventListener('touchstart', onTouchStart, { passive: true });
    main.addEventListener('touchmove', onTouchMove, { passive: true });
    main.addEventListener('touchend', onTouchEnd);
    return () => {
      main.removeEventListener('touchstart', onTouchStart);
      main.removeEventListener('touchmove', onTouchMove);
      main.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  // Swipe left/right to change view (Today ↔ Week ↔ Upcoming) on mobile
  const VIEW_SWIPE_ORDER = useMemo<ViewType[]>(() => ['today', 'week', 'upcoming'], []);
  useEffect(() => {
    const list = taskListRef.current;
    if (!list) return;
    // Disable horizontal swipe navigation between views here to avoid
    // conflicts with per-task swipe actions (Done / +1h / Delete).
    const ENABLE_VIEW_SWIPE = false;
    if (!ENABLE_VIEW_SWIPE) return;
    const THRESHOLD = 60;
    let startX = 0;
    let startY = 0;

    const onTouchStart = (e: TouchEvent) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (window.innerWidth >= 768) return;
      if (!VIEW_SWIPE_ORDER.includes(activeView)) return;
      const endX = e.changedTouches[0].clientX;
      const endY = e.changedTouches[0].clientY;
      const dx = endX - startX;
      const dy = endY - startY;
      if (Math.abs(dx) < THRESHOLD || Math.abs(dy) > Math.abs(dx)) return;
      if (list.scrollTop > 10) return; // only when scrolled to top

      const idx = VIEW_SWIPE_ORDER.indexOf(activeView);
      if (dx < 0 && idx < VIEW_SWIPE_ORDER.length - 1) {
        setActiveView(VIEW_SWIPE_ORDER[idx + 1]);
        setActiveListId(null);
        setActiveTagId(null);
      } else if (dx > 0 && idx > 0) {
        setActiveView(VIEW_SWIPE_ORDER[idx - 1]);
        setActiveListId(null);
        setActiveTagId(null);
      }
    };

    list.addEventListener('touchstart', onTouchStart, { passive: true });
    list.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      list.removeEventListener('touchstart', onTouchStart);
      list.removeEventListener('touchend', onTouchEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView]);

  useEffect(() => {
    return () => {
      if (listLongPressTimer.current != null) window.clearTimeout(listLongPressTimer.current);
      if (tagLongPressTimer.current != null) window.clearTimeout(tagLongPressTimer.current);
    };
  }, []);

  // Form state for editing
  const [editForm, setEditForm] = useState<Partial<TaskDetailsFormState>>({});
  const [newListName, setNewListName] = useState('');
  const [newListColor, setNewListColor] = useState('#3b82f6');
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('#3b82f6');
  const [newTagDefaultListId, setNewTagDefaultListId] = useState<string | null>(null);

  const [shareListModalOpen, setShareListModalOpen] = useState(false);
  const [shareListTarget, setShareListTarget] = useState<TaskList | null>(null);

  const handleShareList = (email: string) => {
    if (!shareListTarget) return;
    const currentShared = shareListTarget.shared_with || [];
    const updatedShared = Array.from(new Set([...currentShared, email]));
    updateTaskList.mutate({
      id: shareListTarget.id,
      data: {
        is_shared: true,
        shared_with: updatedShared,
      },
    });
    setShareListTarget({ ...shareListTarget, is_shared: true, shared_with: updatedShared });
  };

  const handleUnshareList = (email: string) => {
    if (!shareListTarget) return;
    const updatedShared = (shareListTarget.shared_with || []).filter((e) => e.toLowerCase() !== email.toLowerCase());
    updateTaskList.mutate({
      id: shareListTarget.id,
      data: {
        is_shared: updatedShared.length > 0,
        shared_with: updatedShared,
      },
    });
    setShareListTarget({ ...shareListTarget, is_shared: updatedShared.length > 0, shared_with: updatedShared });
  };


  // Convert habits with show_in_tasks=true to task-like objects
  const habitTasks = useMemo(() => {
    const todayDow = new Date().getDay();
    const habitsToShow = allHabits.filter((h) => {
      if (!h.show_in_tasks) return false;
      if (h.frequency !== 'Weekly') return true;
      const weeklyDays = h.week_days ?? [];
      if (!weeklyDays.length) return true; // Backward-compatible: no explicit days means any day.
      return weeklyDays.includes(todayDow);
    });
    return habitsToShow.map(habit => {
      const habitLog = todayHabitLogs.find(log => log.habit_id === habit.id);
      const isCompleted = habitLog?.completed ?? false;
      
      // Create a pseudo-task object for the habit
      const habitTask: Task = {
        id: `habit-${habit.id}`,
        title: habit.title,
        description: habit.description || undefined,
        is_completed: isCompleted,
        completed_at: isCompleted ? habitLog?.completed_at : undefined,
        priority: 'none' as TaskPriority,
        due_date: todayStr,
        due_time: habit.time || undefined,
        reminder: undefined,
        list_id: undefined,
        project_id: undefined,
        tag_ids: [],
        recurrence: 'daily' as TaskRecurrence,
        recurrence_interval: undefined,
        recurrence_days: undefined,
        recurrence_end: undefined,
        parent_id: undefined,
        subtask_order: undefined,
        created_at: habit.created_at,
        updated_at: habit.updated_at,
      };
      return habitTask;
    });
  }, [allHabits, todayHabitLogs, todayStr]);

  // Get tasks based on current view
  const getDisplayTasks = (): Task[] => {
    let tasks: Task[] = [];
    switch (activeView) {
      case 'today':
        tasks = [...overdueTasks, ...todayTasks];
        // Add habit tasks only for today view
        tasks = [...tasks, ...habitTasks];
        break;
      case 'week':
        tasks = [...overdueTasks, ...weekTasks];
        // Add habit tasks for week view too
        tasks = [...tasks, ...habitTasks];
        break;
      case 'upcoming':
        tasks = upcomingTasks;
        break;
      case 'completed':
        tasks = completedTasks.slice(0, 50);
        break;
      case 'wontdo':
        tasks = allTasks.filter((task) => task.is_completed && isWontDoTask(task));
        break;
      case 'list':
        tasks = activeListId ? (allTasks.filter(t => t.list_id === activeListId)) : [];
        break;
      case 'tag':
        tasks = activeTagId ? (allTasks.filter(t => t.tag_ids?.includes(activeTagId))) : [];
        break;
      default:
        tasks = allTasks;
    }

    // Deduplicate tasks by ID to handle potential overlaps (e.g., overdue tasks also appearing in week view)
    const valid = tasks.filter((t): t is Task => Boolean(t && typeof t.id === 'string'));
    return Array.from(new Map(valid.map(task => [task.id, task])).values());
  };

  const hasWontDoMarker = (task: Task) => (task?.description || '').includes(WONT_DO_MARKER);
  const isWontDoTask = (task: Task) => task?.is_wont_do ?? hasWontDoMarker(task);

  const displayTasks = getDisplayTasks();

  const searchQueryNormalized = searchQuery.trim().toLowerCase();
  const searchedTasks = searchQueryNormalized
    ? displayTasks.filter((task) => {
        const tagNames = (Array.isArray(task?.tag_ids) ? task.tag_ids : [])
          .map((id) => tags.find((t) => t?.id === id)?.name || '')
          .join(' ');
        return `${task?.title || ''}\n${task?.description || ''}\n${tagNames}`
          .toLowerCase()
          .includes(searchQueryNormalized);
      })
    : displayTasks;

  const incompleteTasks = searchedTasks.filter(t => !t.is_completed);
  const completedDisplayTasks = searchedTasks.filter((t) => t.is_completed && !isWontDoTask(t));
  const wontDoDisplayTasks = searchedTasks.filter((t) => t.is_completed && isWontDoTask(t));

  const stripWontDoMarker = (text?: string | null) => {
    if (!text) return undefined;
    const cleaned = text.replace(WONT_DO_MARKER, '').replace(/\n{3,}/g, '\n\n').trim();
    return cleaned || undefined;
  };

  const sortTasks = (tasks: Task[]) => {
    const priorityRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2, none: 3 };
    const getRank = (t?: Task) => {
      const p = t?.priority;
      return (p && priorityRank[p] !== undefined) ? priorityRank[p] : 3;
    };
    const byDueAsc = (a: Task, b: Task) => {
      const ad = a?.due_date ? parseDueDateTime(a.due_date, a.due_time) : null;
      const bd = b?.due_date ? parseDueDateTime(b.due_date, b.due_time) : null;
      if (!ad && !bd) return 0;
      if (!ad) return 1;
      if (!bd) return -1;
      return ad.getTime() - bd.getTime();
    };

    const list = (tasks || []).filter((t): t is Task => Boolean(t && typeof t.id === 'string'));
    switch (taskSort) {
      case 'due':
        return list.sort((a, b) => byDueAsc(a, b) || (getRank(a) - getRank(b)));
      case 'priority':
        return list.sort((a, b) => (getRank(a) - getRank(b)) || byDueAsc(a, b));
      case 'alpha':
        return list.sort((a, b) => (a?.title || '').localeCompare(b?.title || ''));
      case 'created':
        return list.sort((a, b) => {
          const timeB = b?.created_at ? new Date(b.created_at).getTime() : 0;
          const timeA = a?.created_at ? new Date(a.created_at).getTime() : 0;
          return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
        });
      case 'smart':
      default:
        return list.sort((a, b) => {
          let overdueA = false;
          let overdueB = false;
          try {
            if (a?.due_date && typeof a.due_date === 'string') {
              const dA = new Date(a.due_date.split('T')[0]);
              overdueA = !isNaN(dA.getTime()) && isPast(dA);
            }
            if (b?.due_date && typeof b.due_date === 'string') {
              const dB = new Date(b.due_date.split('T')[0]);
              overdueB = !isNaN(dB.getTime()) && isPast(dB);
            }
          } catch {
            // ignore date errors
          }
          if (overdueA !== overdueB) return overdueA ? -1 : 1;
          return byDueAsc(a, b) || (getRank(a) - getRank(b));
        });
    }
  };

  const mainTasksToRender = sortTasks(
    activeView === 'completed'
      ? completedDisplayTasks
      : activeView === 'wontdo'
        ? wontDoDisplayTasks
        : incompleteTasks
  );
  const completedTasksToRender = sortTasks(completedDisplayTasks);
  const wontDoTasksToRender = sortTasks(wontDoDisplayTasks);
  const currentSortOption = TASK_SORT_OPTIONS.find((o) => o.value === taskSort) ?? TASK_SORT_OPTIONS[0];
  const cycleSortMode = () => {
    setTaskSort((prev) => {
      const idx = TASK_SORT_OPTIONS.findIndex((o) => o.value === prev);
      const next = TASK_SORT_OPTIONS[(idx + 1) % TASK_SORT_OPTIONS.length].value;
      const label = TASK_SORT_OPTIONS.find((o) => o.value === next)?.label ?? next;
      setSortFeedback(`Sorted by: ${label}`);
      if (sortFeedbackTimeoutRef.current != null) window.clearTimeout(sortFeedbackTimeoutRef.current);
      sortFeedbackTimeoutRef.current = window.setTimeout(() => setSortFeedback(null), 1600);
      return next;
    });
  };
  const activeListCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of allTasks) {
      if (task.is_completed || !task.list_id) continue;
      counts.set(task.list_id, (counts.get(task.list_id) ?? 0) + 1);
    }
    return counts;
  }, [allTasks]);
  const activeTagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of allTasks) {
      if (task.is_completed || !Array.isArray(task.tag_ids)) continue;
      for (const tagId of task.tag_ids) {
        counts.set(tagId, (counts.get(tagId) ?? 0) + 1);
      }
    }
    return counts;
  }, [allTasks]);

  // Handle task toggle - check if it's a habit task
  const handleTaskToggle = (task: Task) => {
    if (task.id.startsWith('habit-')) {
      // Extract habit ID from pseudo-task ID
      const habitId = task.id.replace('habit-', '');
      const habit = allHabits.find(h => h.id === habitId);
      if (habit) {
        const habitLog = todayHabitLogs.find(log => log.habit_id === habitId);
        const isCompleted = habitLog?.completed ?? false;
        const isDetox = habit.habit_type === 'detox';
        const nextCompleted = !isCompleted;
        logHabit.mutate({
          habitId,
          date: todayStr,
          completed: nextCompleted,
          note: isDetox ? (nextCompleted ? 'relapse' : 'relapse-removed') : undefined,
        });
      }
    } else {
      // If this task was previously marked "won't do", a reopen should remove that marker.
      if (task.is_completed && isWontDoTask(task)) {
        updateTask.mutate({
          id: task.id,
          data: {
            is_completed: false,
            is_wont_do: false,
            description: stripWontDoMarker(task.description),
          },
        });
        return;
      }
      toggleTask.mutate(task.id);
    }
  };

  const handleMarkWontDo = (task: Task) => {
    if (task.id.startsWith('habit-')) return;
    if (isWontDoTask(task)) return;
    const baseDescription = stripWontDoMarker(task.description);

    updateTask.mutate({
      id: task.id,
      data: {
        is_completed: true,
        is_wont_do: true,
        completed_at: new Date().toISOString(),
        description: baseDescription,
      },
    });
  };

  // Get view title
  const getViewTitle = (): string => {
    switch (activeView) {
      case 'today':
        return 'Today';
      case 'week':
        return 'This Week';
      case 'upcoming':
        return 'Upcoming';
      case 'completed':
        return 'Completed';
      case 'wontdo':
        return "Won't Do";
      case 'list':
        return taskLists.find(l => l.id === activeListId)?.name || 'Tasks';
      case 'tag':
        return tags.find(t => t.id === activeTagId)?.name || 'Tasks';
      default:
        return 'All Tasks';
    }
  };

  // Suggests the nearest conflict-free awake time slot (same engine the AI brain-dump
  // extractor uses) and prefills the date/time inputs — the user can still freely edit or
  // clear them afterward, this only ever proposes a starting point.
  const handleSuggestTime = () => {
    const avgWakeHour = 8;
    const avgBedHour = avgBedtimeMinutes ? avgBedtimeMinutes / 60 : 23.5;
    const [slot] = distributeTasksAcrossAwakeSlots(
      1,
      { avgWakeHour, avgBedHour, existingTasks: allTasks, calendarEvents },
      newTaskDurationMinutes > 0 ? newTaskDurationMinutes : 30
    );
    if (!slot) return;
    setNewTaskDate(slot.dueDate);
    setNewTaskTime(slot.dueTime);
    setNewTaskRemindersEnabled(true);
    if (newTaskEarlyReminderMinutes === null) setNewTaskEarlyReminderMinutes(0);
    setSuggestedTimeLabel(slot.label);
  };

  // Quick add task (strip date/time shortcut text from title right before adding)
  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseTaskInput(newTaskTitle);

    const selectedListName = newTaskListId ? taskLists.find((l) => l.id === newTaskListId)?.name : null;
    const selectedTagNames = newTaskTagIds.map((id) => tags.find((t) => t.id === id)?.name).filter((n): n is string => !!n);

    const selectedListNameLower = selectedListName?.trim().toLowerCase() ?? null;
    const selectedTagNamesLower = new Set(selectedTagNames.map((n) => n.trim().toLowerCase()));

    const tokenName = (tokenText: string) => tokenText.replace(/^[\s]*[~#]/, '').trim().replace(/[.,!?;:]+$/g, '');

    const rangesToRemove = parsed.detectedTokens
      .filter((t) => {
        if (t.type === 'date' || t.type === 'time') return true;
        if (t.type === 'priority') return parsed.priority != null;
        if (t.type === 'reminder') {
          if (!newTaskRemindersEnabled || newTaskEarlyReminderMinutes == null) return false;
          const m = t.text.match(/\bremind\s+me\s+(\d+)\s*(minutes?|mins?|minute|m|hours?|hr|h)\s+(earlier|before)\b/i);
          if (!m) return false;
          const rawNum = Number(m[1]);
          const unitRaw = (m[2] || '').toLowerCase();
          const isHours = /^h(ours?)?$/.test(unitRaw) || unitRaw === 'hr' || unitRaw === 'h';
          const isMinutes = unitRaw === 'm' || /^min(ute)?s?$/i.test(unitRaw) || unitRaw === 'mins' || unitRaw === 'minute' || unitRaw === 'minutes' || unitRaw === 'min';
          const computed = isHours ? rawNum * 60 : isMinutes ? rawNum : null;
          return computed != null && computed === newTaskEarlyReminderMinutes;
        }
        if (t.type === 'list') return selectedListNameLower != null && tokenName(t.text).toLowerCase() === selectedListNameLower;
        if (t.type === 'tag') return selectedTagNamesLower.has(tokenName(t.text).toLowerCase());
        return false;
      })
      .map((t) => ({ start: t.start, end: t.end }));

    const uniqueRanges = Array.from(
      new Map(rangesToRemove.map((r) => [`${r.start}:${r.end}`, r] as const)).values()
    ).sort((a, b) => b.start - a.start);

    let titleToUse = newTaskTitle;
    for (const r of uniqueRanges) {
      titleToUse = titleToUse.slice(0, r.start) + titleToUse.slice(r.end);
    }
    titleToUse = titleToUse.replace(/\s+/g, ' ').trim();
    if (!titleToUse) return;

    const defaultListId = taskLists.find(l => l.is_default)?.id;
    const taskPayload: CreateInput<Task> = {
      title: titleToUse,
      is_completed: false,
      priority: newTaskPriority,
      tag_ids: newTaskTagIds,
      recurrence: newTaskRecurrence,
      recurrence_interval: newTaskRecurrence === 'none' ? undefined : Math.max(1, newTaskRecurrenceInterval),
      recurrence_days: newTaskRecurrence === 'weekly' ? (newTaskRecurrenceDays.length ? newTaskRecurrenceDays : [new Date().getDay()]) : [],
      recurrence_end_type: newTaskRecurrence === 'none' ? 'never' : newTaskRecurrenceEndType,
      recurrence_end: newTaskRecurrence !== 'none' && newTaskRecurrenceEndType === 'on_date' ? newTaskRecurrenceEnd : undefined,
      recurrence_count: newTaskRecurrence !== 'none' && newTaskRecurrenceEndType === 'after_count' ? Math.max(1, newTaskRecurrenceCount) : undefined,
      reminders_enabled: newTaskRemindersEnabled,
      early_reminder_minutes: newTaskRemindersEnabled ? (newTaskEarlyReminderMinutes ?? null) : undefined,
      list_id:
        newTaskListId ??
        listIdFromTagIds(newTaskTagIds, tags) ??
        (activeView === 'list' && activeListId ? activeListId : defaultListId),
      due_date: newTaskDate || (
        activeView === 'today' ? toDateString(new Date()) :
        (activeView === 'week' || activeView === 'upcoming') ? toDateString(addDays(new Date(), 1)) :
        undefined
      ),
      due_time: newTaskTime || undefined,
      duration_minutes: newTaskDurationMinutes > 0 ? newTaskDurationMinutes : undefined,
    };

    // Active AI Analyzer: Check for duplicate/similar existing tasks before creation
    if (aiEnabled && allTasks.length > 0) {
      setIsCheckingSimilarity(true);
      void analyzeTaskSimilarityWithAI(titleToUse, undefined, allTasks, taskLists, tags)
        .then((result) => {
          if (result.hasDuplicate && result.matches.length > 0) {
            setPendingDraftTaskPayload(taskPayload);
            setSimilarityMatches(result.matches);
            setSimilarityModalOpen(true);
          } else {
            executeDirectTaskCreation(taskPayload);
          }
        })
        .catch(() => {
          executeDirectTaskCreation(taskPayload);
        })
        .finally(() => {
          setIsCheckingSimilarity(false);
        });
      return;
    }

    executeDirectTaskCreation(taskPayload);
  };

  const executeDirectTaskCreation = (payload: CreateInput<Task>) => {
    createTask.mutate(payload, {
      onSuccess: () => {
        setNewTaskTitle('');
        setNewTaskDate('');
        setNewTaskTime('');
        setNewTaskDurationMinutes(45);
        setSuggestedTimeLabel(null);
        setNewTaskPriority('none');
        setNewTaskTagIds([]);
        setNewTaskListId(null);
        setNewTaskRecurrence('none');
        setNewTaskRecurrenceInterval(1);
        setNewTaskRecurrenceEndType('never');
        setNewTaskRecurrenceEnd('');
        setNewTaskRecurrenceCount(5);
        setNewTaskRecurrenceDays([]);
        setNewTaskRemindersEnabled(false);
        setNewTaskEarlyReminderMinutes(null);
        setParseHints([]);
        setShowAdvancedCreate(false);
        setSuggestionTrigger(null);
        setSuggestionQuery('');
        setIsTagSelectorOpen(false);
        setIsAddingTask(false);
        setHighlightedDate(undefined);
        setHighlightedTime(undefined);
        setPendingDraftTaskPayload(null);
      },
    });
  };

  const handleMergeTaskWithExisting = (existingTask: Task, mergedTitle: string, mergedDescription?: string) => {
    updateTask.mutate({
      id: existingTask.id,
      data: {
        title: mergedTitle,
        description: mergedDescription,
      },
    }, {
      onSuccess: () => {
        setSimilarityModalOpen(false);
        setPendingDraftTaskPayload(null);
        setNewTaskTitle('');
        setIsAddingTask(false);
      }
    });
  };

  const handleAddDraftAsSubtask = (existingTask: Task, subtaskTitle: string) => {
    createSubtask.mutate({
      parentId: existingTask.id,
      title: subtaskTitle,
    }, {
      onSuccess: () => {
        setSimilarityModalOpen(false);
        setPendingDraftTaskPayload(null);
        setNewTaskTitle('');
        setIsAddingTask(false);
      }
    });
  };

  const defaultListId = taskLists.find((l) => l.is_default)?.id ?? null;

  const getDefaultEditFormForNewTask = useCallback((): Partial<CreateInput<Task>> & { date_enabled?: boolean; time_enabled?: boolean; url?: string; is_urgent?: boolean; is_flagged?: boolean; location?: string; location_enabled?: boolean; when_messaging?: boolean; early_reminder_minutes?: number | null; ios_reminders_enabled?: boolean } => {
    const defaultDueDate =
      activeView === 'today'
        ? toDateString(new Date())
        : activeView === 'week' || activeView === 'upcoming'
          ? toDateString(addDays(new Date(), 1))
          : undefined;
    return {
      title: '',
      description: '',
      priority: 'none',
      due_date: defaultDueDate?.split('T')[0],
      due_time: undefined,
      date_enabled: !!defaultDueDate,
      time_enabled: false,
      duration_minutes: 45,
      list_id: defaultListId ?? (activeView === 'list' && activeListId ? activeListId : undefined),
      project_id: undefined,
      tag_ids: [],
      recurrence: 'none',
      recurrence_interval: 1,
      recurrence_days: [],
      recurrence_end: undefined,
      recurrence_end_type: 'never',
      recurrence_count: 5,
      reminders_enabled: false,
      url: undefined,
      is_urgent: false,
      is_flagged: false,
      location: undefined,
      location_enabled: false,
      when_messaging: false,
      early_reminder_minutes: null,
      ios_reminders_enabled: false,
      focus_time_seconds: 0,
      attachments: [],
    };
  }, [activeView, defaultListId, activeListId]);

  const handleOpenNewTaskSheet = useCallback(() => {
    setSelectedTask(null);
    setEditForm(getDefaultEditFormForNewTask());
    setIsEditModalOpen(true);
  }, [getDefaultEditFormForNewTask]);

  // Lets the command palette (and anything else) trigger "new task" from
  // outside the Tasks page, since it previously only ever opened via the
  // in-page 'n' keyboard shortcut or the header button.
  useEffect(() => {
    window.addEventListener('lifeos:openNewTask', handleOpenNewTaskSheet);

    if (searchParams.get('quick') === 'add' || searchParams.get('action') === 'new') {
      handleOpenNewTaskSheet();
      searchParams.delete('quick');
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }

    return () => window.removeEventListener('lifeos:openNewTask', handleOpenNewTaskSheet);
  }, [handleOpenNewTaskSheet, searchParams, setSearchParams]);

  // Open Details sheet (full-height bottom sheet)
  const handleEditTask = (task: Task) => {
    setSelectedTask(task);
    setEditForm({
      title: task.title,
      description: task.description,
      priority: task.priority,
      due_date: task.due_date?.split('T')[0],
      due_time: task.due_time?.slice(0, 5) || undefined,
      date_enabled: !!task.due_date,
      time_enabled: !!task.due_time,
      duration_minutes: task.duration_minutes ?? 45,
      list_id: task.list_id,
      project_id: task.project_id,
      tag_ids: task.tag_ids,
      recurrence: task.recurrence,
      recurrence_interval: task.recurrence_interval,
      recurrence_days: task.recurrence_days,
      recurrence_end: task.recurrence_end?.split('T')[0],
      recurrence_end_type: task.recurrence_end_type || (task.recurrence_end ? 'on_date' : 'never'),
      recurrence_count: task.recurrence_count,
      reminders_enabled: task.reminders_enabled ?? false,
      url: task.url ?? undefined,
      is_urgent: task.is_urgent ?? false,
      is_flagged: task.is_flagged ?? false,
      location: task.location ?? undefined,
      location_enabled: !!task.location,
      when_messaging: task.when_messaging ?? false,
      early_reminder_minutes: task.early_reminder_minutes ?? null,
      ios_reminders_enabled: task.ios_reminders_enabled ?? false,
      focus_time_seconds: task.focus_time_seconds ?? 0,
      attachments: task.attachments ?? [],
      created_at: task.created_at,
    });
    setIsEditModalOpen(true);
  };

  // Redirect to edit/add task if navigation state payload contains editTaskId or triggerAdd
  useEffect(() => {
    const state = location.state as { editTaskId?: string; triggerAdd?: boolean; dueDate?: string } | null;
    if (state?.triggerAdd) {
      const defaultForm = getDefaultEditFormForNewTask();
      if (state.dueDate) {
        defaultForm.due_date = state.dueDate;
        defaultForm.date_enabled = true;
      }
      setEditForm(defaultForm);
      setSelectedTask(null);
      setIsEditModalOpen(true);
      navigate(location.pathname, { replace: true, state: {} });
      return;
    }
    if (state?.editTaskId && allTasks.length > 0) {
      const taskId = state.editTaskId;
      const task = allTasks.find((t) => t.id === taskId);
      if (task) {
        handleEditTask(task);
        // Wipe the router state so refreshing/back navigation doesn't reopen the sheet
        navigate(location.pathname, { replace: true, state: {} });
      } else {
        // Fallback: fetch directly from Supabase if it's a subtask or not in allTasks list yet
        import('../lib/supabase').then(({ supabase }) => {
          supabase
            .from('tasks')
            .select('*')
            .eq('id', taskId)
            .single()
            .then(({ data, error }) => {
              if (!error && data) {
                handleEditTask(data as Task);
                navigate(location.pathname, { replace: true, state: {} });
              }
            });
        });
      }
    }
  }, [location.state, allTasks, navigate, location.pathname, getDefaultEditFormForNewTask]);

  // Save task edits (date_enabled/time_enabled control whether due_date/due_time are sent)
  const handleSaveTask = () => {
    if (!selectedTask) return;
    const recurrence = (editForm.recurrence || 'none') as TaskRecurrence;
    const recurrenceEndType = (editForm.recurrence_end_type || 'never') as TaskRecurrenceEndType;
    const dateEnabled = editForm.date_enabled ?? !!editForm.due_date;
    const timeEnabled = editForm.time_enabled ?? !!editForm.due_time;
    const rawTitle = editForm.title ?? '';
    const parsed = parseTaskInput(rawTitle);

    const selectedListName = editForm.list_id ? taskLists.find((l) => l.id === editForm.list_id)?.name : null;
    const selectedListNameLower = selectedListName?.trim().toLowerCase() ?? null;
    const selectedTagNames = (editForm.tag_ids ?? []).map((id) => tags.find((t) => t.id === id)?.name).filter((n): n is string => !!n);
    const selectedTagNamesLower = new Set(selectedTagNames.map((n) => n.trim().toLowerCase()));

    const tokenName = (tokenText: string) => tokenText.replace(/^[\s]*[~#]/, '').trim().replace(/[.,!?;:]+$/g, '').toLowerCase();

    const rangesToRemove = parsed.detectedTokens
      .filter((t) => {
        if (t.type === 'date' || t.type === 'time') return true;
        if (t.type === 'priority') return parsed.priority != null;
        if (t.type === 'reminder') {
          if (!editForm.reminders_enabled || editForm.early_reminder_minutes == null) return false;
          const m = t.text.match(/\bremind\s+me\s+(\d+)\s*(minutes?|mins?|minute|m|hours?|hr|h)\s+(earlier|before)\b/i);
          if (!m) return false;
          const rawNum = Number(m[1]);
          const unitRaw = (m[2] || '').toLowerCase();
          const isHours = /^h(ours?)?$/.test(unitRaw) || unitRaw === 'hr' || unitRaw === 'h';
          const isMinutes = unitRaw === 'm' || /^min(ute)?s?$/i.test(unitRaw) || unitRaw === 'mins' || unitRaw === 'minute' || unitRaw === 'minutes' || unitRaw === 'min';
          const computed = isHours ? rawNum * 60 : isMinutes ? rawNum : null;
          return computed != null && computed === editForm.early_reminder_minutes;
        }
        if (t.type === 'list') return selectedListNameLower != null && tokenName(t.text) === selectedListNameLower;
        if (t.type === 'tag') return selectedTagNamesLower.has(tokenName(t.text));
        return false;
      })
      .map((t) => ({ start: t.start, end: t.end }));

    const uniqueRanges = Array.from(
      new Map(rangesToRemove.map((r) => [`${r.start}:${r.end}`, r] as const)).values()
    ).sort((a, b) => b.start - a.start);

    let titleToSave = rawTitle;
    for (const r of uniqueRanges) {
      titleToSave = titleToSave.slice(0, r.start) + titleToSave.slice(r.end);
    }
    titleToSave = titleToSave.replace(/\s+/g, ' ').trim();
    if (!titleToSave) titleToSave = rawTitle.trim();
    const { date_enabled: _d, time_enabled: _t, ...formRest } = editForm;
    const payload: Partial<CreateInput<Task>> = {
      ...formRest,
      title: titleToSave,
      list_id: editForm.list_id ?? undefined,
      due_date: dateEnabled ? editForm.due_date : undefined,
      due_time: timeEnabled ? editForm.due_time : undefined,
      recurrence,
      reminders_enabled: !!editForm.reminders_enabled,
      ios_reminders_enabled: !!editForm.ios_reminders_enabled,
      recurrence_interval: recurrence === 'none' ? undefined : Math.max(1, Number(editForm.recurrence_interval || 1)),
      duration_minutes: editForm.duration_minutes ? Math.max(1, Number(editForm.duration_minutes)) : undefined,
    };

    if (recurrence !== 'weekly') {
      payload.recurrence_days = [];
    } else if (!Array.isArray(editForm.recurrence_days) || editForm.recurrence_days.length === 0) {
      payload.recurrence_days = [new Date().getDay()];
    }

    if (recurrence === 'none') {
      payload.recurrence_end = undefined;
      payload.recurrence_end_type = 'never';
      payload.recurrence_count = undefined;
      payload.recurrence_days = [];
    } else {
      payload.recurrence_end_type = recurrenceEndType;
      if (recurrenceEndType !== 'on_date') payload.recurrence_end = undefined;
      if (recurrenceEndType !== 'after_count') payload.recurrence_count = undefined;
      if (recurrenceEndType === 'after_count') {
        payload.recurrence_count = Math.max(1, Number(editForm.recurrence_count || 1));
      }
    }

    if (selectedTask.calendar_event_id) {
      const datePart = payload.due_date || selectedTask.due_date;
      const timePart = payload.due_time || selectedTask.due_time || '09:00';
      const duration = payload.duration_minutes ?? selectedTask.duration_minutes ?? 45;
      
      if (datePart) {
        const start = new Date(`${datePart}T${timePart.slice(0, 5)}:00`);
        const end = new Date(start.getTime() + duration * 60 * 1000);
        
        try {
          updateCalendarEvent.mutate({
            id: selectedTask.calendar_event_id,
            data: {
              title: payload.title || selectedTask.title,
              description: payload.description || undefined,
              start_time: start.toISOString(),
              end_time: end.toISOString(),
            }
          });
        } catch (err) {
          console.error('Failed to sync changes to calendar event:', err);
        }
      }
    }

    updateTask.mutate({
      id: selectedTask.id,
      data: payload,
    }, {
      onSuccess: () => {
        setIsEditModalOpen(false);
        setSelectedTask(null);
      },
    });
  };

  const handleCreateFromDetails = () => {
    const recurrence = (editForm.recurrence || 'none') as TaskRecurrence;
    const recurrenceEndType = (editForm.recurrence_end_type || 'never') as TaskRecurrenceEndType;
    const dateEnabled = editForm.date_enabled ?? !!editForm.due_date;
    const timeEnabled = editForm.time_enabled ?? !!editForm.due_time;
    const rawTitle = editForm.title ?? '';
    const parsed = parseTaskInput(rawTitle);

    const selectedListName = editForm.list_id ? taskLists.find((l) => l.id === editForm.list_id)?.name : null;
    const selectedListNameLower = selectedListName?.trim().toLowerCase() ?? null;
    const selectedTagNames = (editForm.tag_ids ?? []).map((id) => tags.find((t) => t.id === id)?.name).filter((n): n is string => !!n);
    const selectedTagNamesLower = new Set(selectedTagNames.map((n) => n.trim().toLowerCase()));

    const tokenName = (tokenText: string) => tokenText.replace(/^[\s]*[~#]/, '').trim().replace(/[.,!?;:]+$/g, '').toLowerCase();

    const rangesToRemove = parsed.detectedTokens
      .filter((t) => {
        if (t.type === 'date' || t.type === 'time') return true;
        if (t.type === 'priority') return parsed.priority != null;
        if (t.type === 'reminder') {
          if (!editForm.reminders_enabled || editForm.early_reminder_minutes == null) return false;
          const m = t.text.match(/\bremind\s+me\s+(\d+)\s*(minutes?|mins?|minute|m|hours?|hr|h)\s+(earlier|before)\b/i);
          if (!m) return false;
          const rawNum = Number(m[1]);
          const unitRaw = (m[2] || '').toLowerCase();
          const isHours = /^h(ours?)?$/.test(unitRaw) || unitRaw === 'hr' || unitRaw === 'h';
          const isMinutes = unitRaw === 'm' || /^min(ute)?s?$/i.test(unitRaw) || unitRaw === 'mins' || unitRaw === 'minute' || unitRaw === 'minutes' || unitRaw === 'min';
          const computed = isHours ? rawNum * 60 : isMinutes ? rawNum : null;
          return computed != null && computed === editForm.early_reminder_minutes;
        }
        if (t.type === 'list') return selectedListNameLower != null && tokenName(t.text) === selectedListNameLower;
        if (t.type === 'tag') return selectedTagNamesLower.has(tokenName(t.text));
        return false;
      })
      .map((t) => ({ start: t.start, end: t.end }));

    const uniqueRanges = Array.from(
      new Map(rangesToRemove.map((r) => [`${r.start}:${r.end}`, r] as const)).values()
    ).sort((a, b) => b.start - a.start);

    let titleToSave = rawTitle;
    for (const r of uniqueRanges) {
      titleToSave = titleToSave.slice(0, r.start) + titleToSave.slice(r.end);
    }
    titleToSave = titleToSave.replace(/\s+/g, ' ').trim();
    if (!titleToSave) titleToSave = rawTitle.trim();

    const initialListId = defaultListId ?? (activeView === 'list' && activeListId ? activeListId : undefined);
    const resolvedListId =
      editForm.list_id ??
      listIdFromTagIds(editForm.tag_ids ?? [], tags) ??
      initialListId;

    const payload: CreateInput<Task> = {
      title: titleToSave,
      description: editForm.description ?? undefined,
      is_completed: false,
      priority: (editForm.priority ?? 'none') as TaskPriority,
      due_date: dateEnabled ? editForm.due_date : undefined,
      due_time: timeEnabled ? editForm.due_time : undefined,
      recurrence,
      reminders_enabled: !!editForm.reminders_enabled,
      ios_reminders_enabled: !!editForm.ios_reminders_enabled,
      recurrence_interval: recurrence === 'none' ? undefined : Math.max(1, Number(editForm.recurrence_interval || 1)),
      duration_minutes: editForm.duration_minutes ? Math.max(1, Number(editForm.duration_minutes)) : undefined,
      list_id: resolvedListId ?? undefined,
      project_id: editForm.project_id as string | undefined,
      tag_ids: editForm.tag_ids ?? [],
      url: editForm.url ?? undefined,
      is_urgent: editForm.is_urgent ?? false,
      is_flagged: editForm.is_flagged ?? false,
      location: editForm.location ?? undefined,
      when_messaging: editForm.when_messaging ?? false,
      early_reminder_minutes: editForm.early_reminder_minutes ?? undefined,
      points_value: editForm.points_value ?? 0,
      attachments: editForm.attachments ?? [],
    };
    if (recurrence !== 'weekly') {
      payload.recurrence_days = [];
    } else if (!Array.isArray(editForm.recurrence_days) || editForm.recurrence_days.length === 0) {
      payload.recurrence_days = [new Date().getDay()];
    }
    if (recurrence === 'none') {
      payload.recurrence_end = undefined;
      payload.recurrence_end_type = 'never';
      payload.recurrence_count = undefined;
      payload.recurrence_days = [];
    } else {
      payload.recurrence_end_type = recurrenceEndType;
      if (recurrenceEndType !== 'on_date') payload.recurrence_end = undefined;
      if (recurrenceEndType !== 'after_count') payload.recurrence_count = undefined;
      if (recurrenceEndType === 'after_count') {
        payload.recurrence_count = Math.max(1, Number(editForm.recurrence_count || 1));
      }
    }

    // Active AI Analyzer: Check for duplicate/similar existing tasks
    if (aiEnabled && allTasks.length > 0) {
      setIsCheckingSimilarity(true);
      void analyzeTaskSimilarityWithAI(titleToSave, editForm.description ?? undefined, allTasks, taskLists, tags)
        .then((result) => {
          if (result.hasDuplicate && result.matches.length > 0) {
            setPendingDraftTaskPayload(payload);
            setSimilarityMatches(result.matches);
            setSimilarityModalOpen(true);
          } else {
            createTask.mutate(payload, {
              onSuccess: () => {
                setIsEditModalOpen(false);
                setSelectedTask(null);
                setEditForm(getDefaultEditFormForNewTask());
              },
            });
          }
        })
        .catch(() => {
          createTask.mutate(payload, {
            onSuccess: () => {
              setIsEditModalOpen(false);
              setSelectedTask(null);
              setEditForm(getDefaultEditFormForNewTask());
            },
          });
        })
        .finally(() => {
          setIsCheckingSimilarity(false);
        });
      return;
    }

    createTask.mutate(payload, {
      onSuccess: () => {
        setIsEditModalOpen(false);
        setSelectedTask(null);
        setEditForm(getDefaultEditFormForNewTask());
      },
    });
  };

  const handleDetailsSave = () => {
    if (selectedTask) {
      handleSaveTask();
    } else {
      if (!editForm.title?.trim()) return;
      handleCreateFromDetails();
    }
  };

  // Create new list
  const handleCreateList = () => {
    if (!newListName.trim()) return;
    const name = newListName.trim();
    if (editingListId) {
      updateTaskList.mutate({
        id: editingListId,
        data: { name, color: newListColor },
      }, {
        onSuccess: () => {
          setNewListName('');
          setEditingListId(null);
          setIsListModalOpen(false);
        },
      });
      return;
    }
    createTaskList.mutate(
      {
        name,
        color: newListColor,
        sort_order: taskLists.length,
        is_default: false,
      },
      {
        onSuccess: () => {
          setNewListName('');
          setIsListModalOpen(false);
        },
      }
    );
  };

  // Create new tag
  const handleCreateTag = () => {
    if (!newTagName.trim()) return;
    const name = newTagName.trim();
    if (editingTagId) {
      updateTag.mutate({
        id: editingTagId,
        data: { name, color: newTagColor, default_list_id: newTagDefaultListId },
      }, {
        onSuccess: () => {
          setNewTagName('');
          setNewTagDefaultListId(null);
          setEditingTagId(null);
          setIsTagModalOpen(false);
        },
      });
      return;
    }
    createTag.mutate(
      {
        name,
        color: newTagColor,
        default_list_id: newTagDefaultListId,
      },
      {
        onSuccess: () => {
          setNewTagName('');
          setNewTagDefaultListId(null);
          setIsTagModalOpen(false);
        },
      }
    );
  };

  const openEditListModal = (listId: string) => {
    const list = taskLists.find((l) => l.id === listId);
    if (!list) return;
    setEditingListId(list.id);
    setNewListName(list.name);
    setNewListColor(list.color);
    setIsListModalOpen(true);
  };

  const openEditTagModal = (tagId: string) => {
    const tag = tags.find((t) => t.id === tagId);
    if (!tag) return;
    setEditingTagId(tag.id);
    setNewTagName(tag.name);
    setNewTagColor(tag.color);
    setNewTagDefaultListId(tag.default_list_id ?? null);
    setIsTagModalOpen(true);
  };


  // Batch Task Actions
  const braindumpTag = tags.find((t) => t?.name?.toLowerCase() === 'braindump');

  const handleSelectAllVisible = () => {
    const ids = new Set<string>();
    mainTasksToRender.forEach((t) => {
      if (t?.id && !isHabitTaskId(t.id)) ids.add(t.id);
    });
    if (showCompleted) {
      completedTasksToRender.forEach((t) => {
        if (t?.id && !isHabitTaskId(t.id)) ids.add(t.id);
      });
    }
    if (showWontDo) {
      wontDoTasksToRender.forEach((t) => {
        if (t?.id && !isHabitTaskId(t.id)) ids.add(t.id);
      });
    }
    setSelectedTaskIds(ids);
  };

  const handleSelectBraindumpTasks = () => {
    const ids = new Set<string>();

    // If already viewing the braindump tag view, select all visible tasks in this tag view
    if (activeView === 'tag' && activeTagId && braindumpTag && activeTagId === braindumpTag.id) {
      mainTasksToRender.forEach((t) => {
        if (t?.id && !isHabitTaskId(t.id)) ids.add(t.id);
      });
      completedTasksToRender.forEach((t) => {
        if (t?.id && !isHabitTaskId(t.id)) ids.add(t.id);
      });
      wontDoTasksToRender.forEach((t) => {
        if (t?.id && !isHabitTaskId(t.id)) ids.add(t.id);
      });
      setSelectedTaskIds(ids);
      return;
    }

    allTasks.forEach((t) => {
      if (!t?.id || isHabitTaskId(t.id)) return;
      const hasBraindumpTag = braindumpTag && Array.isArray(t.tag_ids) && t.tag_ids.includes(braindumpTag.id);
      const hasBraindumpDesc = (t.description || '').toLowerCase().includes('braindump');
      const hasBraindumpNote = Boolean(t.source_note_id);
      if (hasBraindumpTag || hasBraindumpDesc || hasBraindumpNote) {
        ids.add(t.id);
      }
    });
    setSelectedTaskIds(ids);
  };

  const handleToggleTaskSelection = (taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  const handleBatchComplete = async () => {
    if (selectedTaskIds.size === 0) return;
    setIsBatchProcessing(true);
    try {
      const ids = Array.from(selectedTaskIds);
      await Promise.all(
        ids.map((id) =>
          updateTask.mutateAsync({
            id,
            data: { is_completed: true, is_wont_do: false },
          })
        )
      );
      setSelectedTaskIds(new Set());
      setIsSelectionMode(false);
    } catch (err: any) {
      alert(`Batch complete failed: ${err.message}`);
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const handleBatchWontDo = async () => {
    if (selectedTaskIds.size === 0) return;
    setIsBatchProcessing(true);
    try {
      const ids = Array.from(selectedTaskIds);
      await Promise.all(
        ids.map((id) =>
          updateTask.mutateAsync({
            id,
            data: { is_completed: true, is_wont_do: true },
          })
        )
      );
      setSelectedTaskIds(new Set());
      setIsSelectionMode(false);
    } catch (err: any) {
      alert(`Batch mark won't-do failed: ${err.message}`);
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedTaskIds.size === 0) return;
    setIsBatchProcessing(true);
    try {
      const ids = Array.from(selectedTaskIds);
      await batchDeleteTasks.mutateAsync(ids);
      setSelectedTaskIds(new Set());
      setIsSelectionMode(false);
      setIsBatchDeleteConfirmOpen(false);
    } catch (err: any) {
      alert(`Batch delete failed: ${err.message}`);
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const handleBatchMoveList = async (targetListId: string | null) => {
    if (selectedTaskIds.size === 0) return;
    setIsBatchProcessing(true);
    try {
      const ids = Array.from(selectedTaskIds);
      await Promise.all(
        ids.map((id) =>
          updateTask.mutateAsync({
            id,
            data: { list_id: targetListId ?? undefined },
          })
        )
      );
      setIsBatchMoveOpen(false);
      setSelectedTaskIds(new Set());
      setIsSelectionMode(false);
    } catch (err: any) {
      alert(`Batch move failed: ${err.message}`);
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const handleBatchAddTag = async (tagId: string) => {
    if (selectedTaskIds.size === 0) return;
    setIsBatchProcessing(true);
    try {
      const ids = Array.from(selectedTaskIds);
      await Promise.all(
        ids.map((id) => {
          const task = allTasks.find((t) => t.id === id);
          const currentTags = task?.tag_ids || [];
          if (!currentTags.includes(tagId)) {
            return updateTask.mutateAsync({
              id,
              data: { tag_ids: [...currentTags, tagId] },
            });
          }
          return Promise.resolve();
        })
      );
      setIsBatchTagOpen(false);
    } catch (err: any) {
      alert(`Batch add tag failed: ${err.message}`);
    } finally {
      setIsBatchProcessing(false);
    }
  };

  // Postpone task by 1 hour (for swipe action)
  const handlePostponeTask = (task: Task) => {
    const dueDate = parseDueDateTime(task.due_date, task.due_time);
    const next = addHours(dueDate, 1);
    updateTask.mutate({
      id: task.id,
      data: {
        due_date: next.toISOString().split('T')[0],
        due_time: format(next, 'HH:mm'),
      },
    });
  };

  // Smart Scheduler for unscheduled tasks (takes sleep metrics & awake windows into account)
  const unscheduledTasks = useMemo(() => {
    return allTasks.filter(
      (t) => Boolean(t && typeof t.id === 'string' && !t.is_completed && !t.is_wont_do && !t.due_date && !isHabitTaskId(t.id))
    );
  }, [allTasks]);

  // Calculate awake window from user's sleep metrics (shared by both schedule modes)
  const computeAwakeWindow = useCallback(() => {
    let wakeHour = 8;
    let bedHour = 23.5;
    if (avgBedtimeMinutes !== null && avgBedtimeMinutes !== undefined) {
      const bedtimeMinutes = avgBedtimeMinutes;
      const sleepDuration = avgSleepMinutes || 450;
      const wakeMinutes = (bedtimeMinutes + sleepDuration) % (24 * 60);
      const calcWake = Math.floor(wakeMinutes / 60);
      const calcBed = Math.floor(bedtimeMinutes / 60);
      if (calcWake >= 5 && calcWake <= 12) wakeHour = calcWake;
      if (calcBed >= 20 || calcBed <= 4) bedHour = calcBed <= 4 ? 24 + calcBed : calcBed;
    }
    return { wakeHour, bedHour };
  }, [avgBedtimeMinutes, avgSleepMinutes]);

  const generateSmartSchedulePlan = useCallback((horizon: 'week' | 'month' = smartScheduleHorizon) => {
    if (unscheduledTasks.length === 0) return [];

    const { wakeHour, bedHour } = computeAwakeWindow();

    // Estimate durations per task based on semantic analysis (calls, quick replies vs deep work, study, etc.)
    const estimatedDurations = unscheduledTasks.map((t) => estimateTaskDuration(t));
    const horizonDays = horizon === 'month' ? 30 : 7;

    // Distribute across open slots with smart pacing across the horizon, but pin any task
    // whose title names an explicit date (e.g. "Meeting — 10/9") to that date instead.
    const slots = scheduleRespectingTitleDates(
      unscheduledTasks,
      estimatedDurations,
      allTasks,
      calendarEvents,
      wakeHour,
      bedHour,
      horizonDays,
    );

    return unscheduledTasks.map((task, index) => {
      const slot = slots[index] || slots[slots.length - 1];
      const dur = estimatedDurations[index] || slot?.durationMinutes || 30;
      return {
        task,
        dueDate: slot?.dueDate || format(new Date(), 'yyyy-MM-dd'),
        dueTime: slot?.dueTime || '10:00',
        durationMinutes: dur,
        label: slot?.label || 'Today at 10:00 AM',
        conflictFree: slot?.conflictFree ?? true,
      };
    });
  }, [unscheduledTasks, smartScheduleHorizon, computeAwakeWindow, allTasks, calendarEvents]);

  // Already-scheduled tasks landing in the current calendar week (Mon-Sun), plus anything
  // still overdue from before it, that are eligible to be re-spread by the "Reorganize
  // This Week" mode.
  const currentWeekScheduledTasks = useMemo(() => {
    const combined = [...overdueTasks, ...weekTasks];
    const seen = new Set<string>();
    return combined.filter((t) => {
      if (!t || typeof t.id !== 'string') return false;
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return !t.is_completed && !t.is_wont_do && !!t.due_date && !isHabitTaskId(t.id);
    });
  }, [weekTasks, overdueTasks]);

  // Selected tasks eligible for reorganization in batch mode
  const selectedTasks = useMemo(() => {
    if (selectedTaskIds.size === 0) return [];
    return allTasks.filter((t) => Boolean(t && typeof t.id === 'string' && selectedTaskIds.has(t.id) && !isHabitTaskId(t.id) && !t.is_wont_do));
  }, [allTasks, selectedTaskIds]);

  // Re-spreads tasks already scheduled for the current week or arbitrarily selected tasks
  // across a wider or narrower horizon (stretch across the week, or across the whole month)
  // instead of leaving them bunched up on the days they were originally dropped on.
  const generateReorganizePlan = useCallback(
    (horizon: 'week' | 'month' = smartScheduleHorizon, tasksToReorganize?: Task[]) => {
      const tasks = tasksToReorganize ?? currentWeekScheduledTasks;
      if (tasks.length === 0) return [];

      const { wakeHour, bedHour } = computeAwakeWindow();
      const estimatedDurations = tasks.map((t) => t.duration_minutes || estimateTaskDuration(t));
      const horizonDays = horizon === 'month' ? 30 : 7;

      // Treat every other active task/event as a fixed obstacle; only the tasks being
      // reorganized are free to move.
      const reorganizeIds = new Set(tasks.map((t) => t.id));
      const otherTasks = allTasks.filter((t) => !reorganizeIds.has(t.id));

      const slots = scheduleRespectingTitleDates(
        tasks,
        estimatedDurations,
        otherTasks,
        calendarEvents,
        wakeHour,
        bedHour,
        horizonDays,
      );

      return tasks.map((task, index) => {
        const slot = slots[index] || slots[slots.length - 1];
        const dur = estimatedDurations[index] || slot?.durationMinutes || 30;
        return {
          task,
          dueDate: slot?.dueDate || task.due_date || format(new Date(), 'yyyy-MM-dd'),
          dueTime: slot?.dueTime || task.due_time || '10:00',
          durationMinutes: dur,
          label: slot?.label || 'Today at 10:00 AM',
          conflictFree: slot?.conflictFree ?? true,
        };
      });
    },
    [currentWeekScheduledTasks, smartScheduleHorizon, computeAwakeWindow, allTasks, calendarEvents]
  );

  const generatePlanForMode = useCallback(
    (mode: 'unscheduled' | 'reorganize' | 'selected', horizon: 'week' | 'month') => {
      if (mode === 'selected') return generateReorganizePlan(horizon, selectedTasks);
      if (mode === 'reorganize') return generateReorganizePlan(horizon, currentWeekScheduledTasks);
      return generateSmartSchedulePlan(horizon);
    },
    [generateReorganizePlan, generateSmartSchedulePlan, selectedTasks, currentWeekScheduledTasks]
  );

  const handleOpenSmartSchedule = (mode?: 'unscheduled' | 'reorganize' | 'selected') => {
    const targetMode = mode || (selectedTasks.length > 0 ? 'selected' : 'unscheduled');
    setSmartScheduleMode(targetMode);
    const plan = generatePlanForMode(targetMode, smartScheduleHorizon);
    setSmartSchedulePlan(plan);
    setIsSmartScheduleModalOpen(true);
  };

  const handleApplySmartSchedule = async () => {
    if (smartSchedulePlan.length === 0) return;
    setIsSmartScheduling(true);
    try {
      for (const item of smartSchedulePlan) {
        // Skip the per-mutation cache invalidation here — refetching after every single
        // item mid-loop caused the task list behind this modal to flicker (tasks visibly
        // jumping one at a time); invalidate once after the whole batch instead.
        await updateTask.mutateAsync({
          id: item.task.id,
          data: {
            due_date: item.dueDate,
            due_time: item.dueTime,
            duration_minutes: item.durationMinutes,
            is_completed: false,
          },
          skipInvalidate: true,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setIsSmartScheduleModalOpen(false);
      setSmartSchedulePlan([]);
      if (smartScheduleMode === 'selected') {
        setSelectedTaskIds(new Set());
        setIsSelectionMode(false);
      }
    } catch (err) {
      console.error('Failed to apply smart schedule:', err);
    } finally {
      setIsSmartScheduling(false);
    }
  };

  // Format due date display
  const formatDueDate = (task: Task): { text: string; className: string } => {
    if (!task?.due_date) return { text: '', className: '' };

    try {
      const rawDate = typeof task.due_date === 'string' ? task.due_date : ((task.due_date as unknown) instanceof Date ? (task.due_date as unknown as Date).toISOString() : '');
      const dueDate = new Date(rawDate.split('T')[0]);
      if (Number.isNaN(dueDate.getTime())) return { text: '', className: '' };
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (isToday(dueDate)) {
        return { text: 'Today', className: 'text-blue-600 dark:text-blue-400' };
      }
      if (isPast(dueDate) && !task.is_completed) {
        return { text: format(dueDate, 'MMM d'), className: 'text-red-500' };
      }
      if (isTomorrow(dueDate)) {
        return { text: 'Tomorrow', className: 'text-amber-500' };
      }
      return { text: format(dueDate, 'MMM d'), className: 'text-muted-foreground' };
    } catch {
      return { text: '', className: '' };
    }
  };

  return (
    <div className="flex flex-1 min-h-0 -m-4 md:-m-6 relative">
      {/* Mobile Sidebar Backdrop */}
      {showListsSidebar && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-[270]"
          onClick={() => setShowListsSidebar(false)}
        />
      )}

      {/* Sidebar - Fixed overlay on mobile; rendered cleanly above bottom bar */}
      <aside
        className={cn(
          "flex flex-col border-e border-border bg-card transition-all duration-300 shrink-0",
          "fixed md:relative inset-y-0 start-0 z-[280] md:z-auto md:min-h-0",
          "h-[100dvh] md:h-full md:min-h-full",
          "overflow-hidden",
          "pt-[env(safe-area-inset-top)] pb-[calc(16px+env(safe-area-inset-bottom))] md:pb-4",
          showListsSidebar ? "w-[min(20rem,85vw)] md:w-80 translate-x-0" : "-translate-x-full rtl:translate-x-full md:translate-x-0 md:rtl:translate-x-0 md:w-0 md:min-w-0 md:overflow-hidden"
        )}
      >
        <div className="p-4 space-y-0.5 shrink-0">
          <span className="block px-4 mb-2 text-xs font-medium text-muted-foreground">Smart Lists</span>
          {/* Smart Lists - text-base on mobile so not small/cut */}
          {SMART_LISTS.map((list) => (
            <button
              key={list.id}
              onClick={() => { setActiveView(list.viewType as ViewType); setActiveListId(null); setActiveTagId(null); }}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-base md:text-sm font-medium transition-colors",
                activeView === list.viewType ? list.colorClass : "hover:bg-secondary text-muted-foreground"
              )}
            >
              <list.icon size={22} className="shrink-0 md:w-[18px] md:h-[18px]" />
              <span className="flex-1 min-w-0 text-start">{list.label}</span>
              <span className="text-sm md:text-xs shrink-0">
                {list.id === 'today' && list.getCount(todayTasks, overdueTasks)}
                {list.id === 'week' && list.getCount(weekTasks)}
                {list.id === 'upcoming' && list.getCount(upcomingTasks)}
                {list.id === 'all' && list.getCount(allTasks)}
                {list.id === 'completed' && list.getCount(allTasks)}
                {list.id === 'wontdo' && list.getCount(allTasks)}
              </span>
            </button>
          ))}
        </div>

        <div className="border-t border-border shrink-0" />

        <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-muted-foreground">Lists</span>
            <button
              onClick={() => {
                setEditingListId(null);
                setNewListName('');
                setNewListColor('#3b82f6');
                setIsListModalOpen(true);
              }}
              className="p-2 rounded-lg hover:bg-secondary transition-colors touch-manipulation"
              aria-label="Add list"
            >
              <Plus size={20} className="md:w-[14px] md:h-[14px]" />
            </button>
          </div>
          <div className="space-y-0.5">
            {taskLists.map((list) => (
              <div
                key={list.id}
                className={cn(
                  "w-full flex items-center gap-1 rounded-xl pe-1 transition-colors",
                  activeView === 'list' && activeListId === list.id ? "bg-secondary text-foreground" : "hover:bg-secondary text-muted-foreground"
                )}
                onTouchStart={() => {
                  if (!isTouchDevice) return;
                  if (listLongPressTimer.current != null) window.clearTimeout(listLongPressTimer.current);
                  listLongPressTimer.current = window.setTimeout(() => {
                    haptic('longPress');
                    setActiveListActionsId(list.id);
                  }, 450);
                }}
                onTouchEnd={() => {
                  if (listLongPressTimer.current != null) {
                    window.clearTimeout(listLongPressTimer.current);
                    listLongPressTimer.current = null;
                  }
                }}
                onTouchCancel={() => {
                  if (listLongPressTimer.current != null) {
                    window.clearTimeout(listLongPressTimer.current);
                    listLongPressTimer.current = null;
                  }
                }}
              >
                <button
                  onClick={() => {
                    setActiveView('list');
                    setActiveListId(list.id);
                    setActiveTagId(null);
                    if (!isTouchDevice) {
                      setActiveListActionsId((prev) => (prev === list.id ? null : list.id));
                    }
                  }}
                  className="flex-1 min-w-0 flex items-center gap-3 px-3 py-3 text-base md:text-sm font-medium"
                >
                  <div className="w-4 h-4 rounded shrink-0" style={{ backgroundColor: list.color }} />
                  <span className="flex-1 min-w-0 text-start break-words flex items-center gap-1.5">
                    {list.name}
                    {list.is_shared && <span title="Shared list" className="inline-flex shrink-0"><Users size={12} className="text-indigo-400" /></span>}
                  </span>
                  <span className="text-sm md:text-xs shrink-0">{activeListCounts.get(list.id) ?? 0}</span>
                </button>
                {activeListActionsId === list.id && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShareListTarget(list);
                        setShareListModalOpen(true);
                      }}
                      className="p-1.5 rounded hover:bg-background/70 text-indigo-400"
                      aria-label={`Share list ${list.name}`}
                      title="Share list"
                    >
                      <Users size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditListModal(list.id);
                      }}
                      className="p-1.5 rounded hover:bg-background/70"
                      aria-label={`Edit list ${list.name}`}
                      title="Edit list"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setListToDeleteId(list.id);
                      }}
                      className="p-1.5 rounded hover:bg-destructive/20 text-destructive"
                      aria-label={`Delete list ${list.name}`}
                      title="Delete list"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between mt-4 mb-2">
            <span className="text-xs font-medium text-muted-foreground">Tags</span>
            <button
              onClick={() => {
                setEditingTagId(null);
                setNewTagName('');
                setNewTagColor('#3b82f6');
                setNewTagDefaultListId(null);
                setIsTagModalOpen(true);
              }}
              className="p-2 rounded-lg hover:bg-secondary transition-colors touch-manipulation"
              aria-label="Add tag"
            >
              <Plus size={20} className="md:w-[14px] md:h-[14px]" />
            </button>
          </div>
          <div className="space-y-0.5">
            {tagsToShow.map((tag) => (
              <div
                key={tag.id}
                className={cn(
                  "w-full flex items-center gap-1 rounded-xl pe-1 transition-colors",
                  activeView === 'tag' && activeTagId === tag.id ? "bg-secondary text-foreground" : "hover:bg-secondary text-muted-foreground"
                )}
                onTouchStart={() => {
                  if (!isTouchDevice) return;
                  if (tagLongPressTimer.current != null) window.clearTimeout(tagLongPressTimer.current);
                  tagLongPressTimer.current = window.setTimeout(() => {
                    haptic('longPress');
                    setActiveTagActionsId(tag.id);
                  }, 450);
                }}
                onTouchEnd={() => {
                  if (tagLongPressTimer.current != null) {
                    window.clearTimeout(tagLongPressTimer.current);
                    tagLongPressTimer.current = null;
                  }
                }}
                onTouchCancel={() => {
                  if (tagLongPressTimer.current != null) {
                    window.clearTimeout(tagLongPressTimer.current);
                    tagLongPressTimer.current = null;
                  }
                }}
              >
                <button
                  onClick={() => {
                    setActiveView('tag');
                    setActiveTagId(tag.id);
                    setActiveListId(null);
                    if (!isTouchDevice) {
                      setActiveTagActionsId((prev) => (prev === tag.id ? null : tag.id));
                    }
                  }}
                  className="flex-1 min-w-0 flex items-center gap-3 px-3 py-3 text-base md:text-sm font-medium"
                >
                  <TagIcon size={18} className="shrink-0 md:w-[14px] md:h-[14px]" style={{ color: tag.color }} />
                  <span className="flex-1 min-w-0 text-start break-words">{tag.name}</span>
                  <span className="text-sm md:text-xs shrink-0">{activeTagCounts.get(tag.id) ?? 0}</span>
                </button>
                {activeTagActionsId === tag.id && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditTagModal(tag.id);
                      }}
                      className="p-1.5 rounded hover:bg-background/70"
                      aria-label={`Edit tag ${tag.name}`}
                      title="Edit tag"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTagToDeleteId(tag.id);
                      }}
                      className="p-1.5 rounded hover:bg-destructive/20 text-destructive"
                      aria-label={`Delete tag ${tag.name}`}
                      title="Delete tag"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </div>
            ))}
            {hiddenTagsCount > 0 && (
              <button
                onClick={() => setTagsExpanded(true)}
                className="w-full flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              >
                +{hiddenTagsCount} more
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content - swipe from left edge to open sidebar on mobile */}
      <main ref={mainContentRef} className="flex-1 min-w-0 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <header className="flex items-center justify-between px-3 sm:px-6 pt-4 pb-2">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowListsSidebar(!showListsSidebar)}
              className="p-2 rounded-lg hover:bg-secondary transition-colors md:hidden"
            >
              <ListTodo size={20} />
            </button>
            <h1 className="text-3xl font-bold tracking-tight">{getViewTitle()}</h1>
            {activeView === 'list' && activeListId && (() => {
              const currentList = taskLists.find(l => l.id === activeListId);
              if (!currentList) return null;
              return (
                <button
                  type="button"
                  onClick={() => {
                    setShareListTarget(currentList);
                    setShareListModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold text-foreground transition-all cursor-pointer shadow-xs ms-2"
                >
                  <Users className="size-3.5 text-indigo-400" />
                  <span>{currentList.is_shared ? `Shared (${currentList.shared_with?.length || 0})` : 'Share List'}</span>
                </button>
              );
            })()}
            {activeView === 'today' && overdueTasks.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-500 text-xs font-medium">
                {overdueTasks.length} overdue
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isSearchOpen ? (
              <div className="flex items-center gap-1.5 rounded-full border border-border bg-card/70 ps-3 pe-1.5 h-9 w-[160px] sm:w-[220px] transition-all">
                <Search size={14} className="text-muted-foreground shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSearchQuery('');
                      setIsSearchOpen(false);
                    }
                  }}
                  placeholder="Search tasks..."
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setIsSearchOpen(false);
                  }}
                  className="p-1 rounded-full hover:bg-secondary text-muted-foreground shrink-0"
                  aria-label="Close search"
                  title="Close search"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsSearchOpen(true);
                  requestAnimationFrame(() => searchInputRef.current?.focus());
                }}
                className="h-9 w-9 rounded-full border border-border bg-card/70 hover:bg-secondary transition-colors flex items-center justify-center"
                title="Search tasks"
                aria-label="Search tasks"
              >
                <Search size={16} className="text-muted-foreground" />
              </button>
            )}
            <div className="hidden sm:flex items-center rounded-full border border-border bg-card/70 p-0.5">
              <button
                type="button"
                onClick={() => setDisplayMode('list')}
                className={cn(
                  "h-8 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-medium transition-colors",
                  displayMode === 'list' ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
                title="List view"
                aria-pressed={displayMode === 'list'}
              >
                <ListTodo size={14} />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('board')}
                className={cn(
                  "h-8 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-medium transition-colors",
                  displayMode === 'board' ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
                title="Board view (Kanban)"
                aria-pressed={displayMode === 'board'}
              >
                <Columns3 size={14} />
                <span>Board</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('gantt')}
                className={cn(
                  "h-8 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-medium transition-colors",
                  displayMode === 'gantt' ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
                title="Timeline view (Gantt)"
                aria-pressed={displayMode === 'gantt'}
              >
                <CalendarDays size={14} />
                <span>Timeline</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleOpenSmartSchedule(selectedTasks.length > 0 ? 'selected' : 'unscheduled')}
              className={cn(
                "h-9 px-2.5 rounded-full border transition-all flex items-center gap-1.5 text-xs font-medium",
                selectedTasks.length > 0 || unscheduledTasks.length > 0
                  ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 shadow-xs"
                  : "border-border bg-card/70 hover:bg-secondary text-muted-foreground"
              )}
              title={
                selectedTasks.length > 0
                  ? `Reorganize ${selectedTasks.length} selected task${selectedTasks.length > 1 ? 's' : ''}`
                  : unscheduledTasks.length > 0
                  ? `Smart schedule ${unscheduledTasks.length} unscheduled task${unscheduledTasks.length > 1 ? 's' : ''}`
                  : "Smart schedule or reorganize tasks"
              }
              aria-label="Smart schedule or reorganize tasks"
            >
              <Wand2 size={14} />
              <span className="hidden sm:inline">{selectedTasks.length > 0 ? "Reorganize" : "Schedule"}</span>
              {(selectedTasks.length > 0 || unscheduledTasks.length > 0) && (
                <span className="text-caption px-1.5 py-0.2 rounded-full bg-primary text-primary-foreground font-bold">
                  {selectedTasks.length > 0 ? selectedTasks.length : unscheduledTasks.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={cycleSortMode}
              className="h-9 w-9 rounded-full border border-border bg-card/70 hover:bg-secondary transition-colors flex items-center justify-center"
              title={`Sort: ${currentSortOption.label} (press S to cycle)`}
              aria-label={`Cycle sort mode. Current: ${currentSortOption.label}`}
            >
              <ArrowUpDown size={16} className="text-muted-foreground" />
            </button>
            {sortFeedback && (
              <span className="text-xs text-muted-foreground bg-secondary/70 border border-border px-2 py-1 rounded-lg whitespace-nowrap">
                {sortFeedback}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                if (isSelectionMode) {
                  setIsSelectionMode(false);
                  setSelectedTaskIds(new Set());
                } else {
                  setIsSelectionMode(true);
                }
              }}
              className={cn(
                "h-9 px-2.5 rounded-full border transition-all flex items-center gap-1.5 text-xs font-medium shrink-0",
                isSelectionMode
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-card/70 hover:bg-secondary text-muted-foreground"
              )}
              title={isSelectionMode ? "Cancel selection" : "Select tasks"}
              aria-label="Select tasks"
            >
              <CheckSquare size={15} />
              <span className="hidden sm:inline">{isSelectionMode ? "Done" : "Select"}</span>
            </button>
            <span data-tasks-header-add>
              <AddButton onClick={handleOpenNewTaskSheet} label="Add task" />
            </span>
          </div>
        </header>

        {/* Task List - swipe L/R at top to change view (Today/Week/Upcoming) on mobile */}
        <div ref={taskListRef} className="flex-1 overflow-y-auto p-4 pb-24 relative">
          {/* Batch Selection Action Bar */}
          {isSelectionMode && (
            <div className="mb-4 p-3 bg-secondary/70 border border-border rounded-xl flex items-center justify-between gap-2 flex-wrap animate-fade-in">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {selectedTaskIds.size} selected
                </span>
                <button
                  type="button"
                  onClick={handleSelectAllVisible}
                  className="text-xs text-primary hover:underline font-medium px-1.5 py-0.5"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleSelectBraindumpTasks}
                  className="text-xs bg-primary/15 text-primary hover:bg-primary/25 rounded px-2 py-0.5 font-medium transition-colors"
                >
                  Select Brain Dump
                </button>
                {selectedTaskIds.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTaskIds(new Set())}
                    className="text-xs text-muted-foreground hover:text-foreground font-medium px-1.5 py-0.5"
                  >
                    Deselect
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={selectedTaskIds.size === 0 || isBatchProcessing}
                  onClick={handleBatchComplete}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-green-500/15 text-green-600 dark:text-green-400 hover:bg-green-500/25 disabled:opacity-40 transition-colors flex items-center gap-1"
                >
                  <CheckCircle2 size={13} />
                  <span>Done</span>
                </button>
                <button
                  type="button"
                  disabled={selectedTaskIds.size === 0 || isBatchProcessing}
                  onClick={handleBatchWontDo}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-500/25 disabled:opacity-40 transition-colors flex items-center gap-1"
                >
                  <CircleSlash2 size={13} />
                  <span>Won't do</span>
                </button>
                <button
                  type="button"
                  disabled={selectedTaskIds.size === 0 || isBatchProcessing}
                  onClick={() => handleOpenSmartSchedule('selected')}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-primary/15 text-primary hover:bg-primary/25 disabled:opacity-40 transition-colors flex items-center gap-1"
                >
                  <Wand2 size={13} />
                  <span>Reorganize</span>
                </button>
                <button
                  type="button"
                  disabled={selectedTaskIds.size === 0 || isBatchProcessing}
                  onClick={() => setIsBatchMoveOpen(true)}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-500/25 disabled:opacity-40 transition-colors flex items-center gap-1"
                >
                  <FolderInput size={13} />
                  <span>Move</span>
                </button>
                <button
                  type="button"
                  disabled={selectedTaskIds.size === 0 || isBatchProcessing}
                  onClick={() => setIsBatchTagOpen(true)}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-400 hover:bg-purple-500/25 disabled:opacity-40 transition-colors flex items-center gap-1"
                >
                  <TagIcon size={13} />
                  <span>Tag</span>
                </button>
                <button
                  type="button"
                  disabled={selectedTaskIds.size === 0 || isBatchProcessing}
                  onClick={() => setIsBatchDeleteConfirmOpen(true)}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/25 disabled:opacity-40 transition-colors flex items-center gap-1"
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}
          {/* Quick Add */}
          {isAddingTask && (
            <form onSubmit={handleQuickAdd} className="mb-4 p-3 rounded-xl border border-border bg-card relative">
              <div className="relative flex items-center justify-between gap-2">
                <input
                  ref={quickAddRef}
                  autoFocus
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => handleQuickAddTitleChange(e.target.value)}
                  placeholder=""
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground pe-8"
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSuggestionTrigger(null);
                      setIsAddingTask(false);
                      setNewTaskTitle('');
                      setNewTaskDate('');
                      setNewTaskTime('');
                      setNewTaskPriority('none');
                      setNewTaskTagIds([]);
                      setNewTaskListId(null);
                      setNewTaskRecurrence('none');
                      setNewTaskRecurrenceInterval(1);
                      setNewTaskRecurrenceEndType('never');
                      setNewTaskRecurrenceEnd('');
                      setNewTaskRecurrenceCount(5);
                      setNewTaskRecurrenceDays([]);
                      setNewTaskRemindersEnabled(false);
                      setNewTaskEarlyReminderMinutes(null);
                      setParseHints([]);
                      setShowAdvancedCreate(false);
                      setIsTagSelectorOpen(false);
                      setSuggestionQuery('');
                      setHighlightedDate(undefined); // Clear highlights
                      setHighlightedTime(undefined); // Clear highlights
                    }
                  }}
                />
                <div className="flex items-center gap-1 shrink-0">
                  {aiEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
                        if (!SpeechRecognition) {
                          alert('Voice dictation is not supported on this device/browser.');
                          return;
                        }
                        try {
                          const recognition = new SpeechRecognition();
                          recognition.lang = 'ar-EG';
                          recognition.continuous = false;
                          recognition.interimResults = false;
                          setIsParsing(true);
                          recognition.onresult = (event: any) => {
                            const transcript = event.results[0]?.[0]?.transcript;
                            if (transcript) {
                              setNewTaskTitle((prev) => (prev ? `${prev} ${transcript}` : transcript));
                            }
                            setIsParsing(false);
                          };
                          recognition.onerror = () => setIsParsing(false);
                          recognition.onend = () => setIsParsing(false);
                          recognition.start();
                        } catch {
                          setIsParsing(false);
                        }
                      }}
                      className={cn(
                        "p-1.5 text-xs hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground shrink-0",
                        isParsing && "text-red-500"
                      )}
                      title="Voice Dictate Task"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                  )}
                  <button
                      type="button"
                      disabled={isParsing}
                      onClick={async () => {
                        try {
                          setIsParsing(true);
                          const systemPrompt = `You are an expert natural language task parser. Parse the task description relative to today's date: ${new Date().toISOString().split('T')[0]} (which is a ${format(new Date(), 'EEEE')}).
Extract:
- title (string): Clean task title without dates/times/priorities.
- due_date (string, format YYYY-MM-DD, optional): The computed due date.
- due_time (string, format HH:mm, optional): 24h time.
- priority (string, values: "high", "medium", "low", "none", default "none"): Priority.

Return ONLY raw JSON.`;
                          const res = await askAI(systemPrompt, newTaskTitle, true);
                          const parsed = extractJSON(res);
                          if (parsed.title) setNewTaskTitle(parsed.title);
                          if (parsed.due_date) setNewTaskDate(parsed.due_date);
                          if (parsed.due_time) {
                            setNewTaskTime(parsed.due_time);
                            setNewTaskRemindersEnabled(true);
                            if (newTaskEarlyReminderMinutes === null) {
                              setNewTaskEarlyReminderMinutes(0);
                            }
                          }
                          if (parsed.priority) setNewTaskPriority(parsed.priority);
                        } catch (err) {
                          console.error("AI Quick Add Parse error:", err);
                        } finally {
                          setIsParsing(false);
                        }
                      }}
                      className="p-1 text-xs hover:bg-secondary rounded transition-colors text-muted-foreground hover:text-foreground shrink-0"
                      title="Parse with Bynara AI (Standard)"
                    >
                      ✨
                    </button>
                    <button
                      type="button"
                      disabled={isParsing}
                      onClick={async () => {
                        try {
                          setIsParsing(true);
                          const systemPrompt = `You are an expert natural language task parser specialized in Egyptian Arabic dialect (اللهجة المصرية) and English mixed inputs. Parse the task description relative to today's date: ${new Date().toISOString().split('T')[0]} (which is a ${format(new Date(), 'EEEE')}).

Understand Egyptian dialect expressions for dates and relative times:
- "النهارده" = today
- "بكره" / "بكرة" = tomorrow
- "بعد بكره" / "بعد بكرة" = day after tomorrow
- "الجمعة الجاية" = next Friday (or any weekday: السبت, الأحد, الإثنين, الثلاثاء, الأربعاء, الخميس, الجمعة)
- "الساعة X" = at X time (convert to 24h format HH:mm)
- "ضروري" / "مهم جداً" = high priority
- "فكرني" / "اعمل" = action prefix (clean title from these prefixes)

Extract:
- title (string): Clean task title in Egyptian Arabic or English without dates/times/priorities.
- due_date (string, format YYYY-MM-DD, optional): The computed due date.
- due_time (string, format HH:mm, optional): 24h time.
- priority (string, values: "high", "medium", "low", "none", default "none"): Priority.

Return ONLY raw JSON.`;
                          const res = await askAI(systemPrompt, newTaskTitle, true);
                          const parsed = extractJSON(res);
                          if (parsed.title) setNewTaskTitle(parsed.title);
                          if (parsed.due_date) setNewTaskDate(parsed.due_date);
                          if (parsed.due_time) {
                            setNewTaskTime(parsed.due_time);
                            setNewTaskRemindersEnabled(true);
                            if (newTaskEarlyReminderMinutes === null) {
                              setNewTaskEarlyReminderMinutes(0);
                            }
                          }
                          if (parsed.priority) setNewTaskPriority(parsed.priority);
                        } catch (err) {
                          console.error("AI Egyptian Arabic Parse error:", err);
                        } finally {
                          setIsParsing(false);
                        }
                      }}
                      className="p-1 text-xs hover:bg-secondary rounded transition-colors text-muted-foreground hover:text-foreground shrink-0 font-medium flex items-center gap-0.5"
                      title="Parse with Egyptian Arabic Dialect AI"
                    >
                      <span>🇪🇬</span>
                    </button>
                  </div>
              </div>
              {/* Visual feedback for parsed date/time */}
              {(highlightedDate || highlightedTime) && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
                  {highlightedDate && (
                    <span className="flex items-center gap-1 bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                      <CalendarIcon size={12} /> {highlightedDate}
                    </span>
                  )}
                  {highlightedTime && (
                    <span className="flex items-center gap-1 bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                      <Clock size={12} /> {highlightedTime}
                    </span>
                  )}
                </div>
              )}

              {parseHints.length > 0 && (
                <div className="mt-2 p-2 rounded-lg border border-border bg-secondary/20">
                  <p className="text-xs text-muted-foreground">{parseHints.join(' • ')}</p>
                </div>
              )}

              {(newTaskListId || newTaskTagIds.length > 0 || newTaskPriority !== 'none' || newTaskRemindersEnabled) && (
                <div className="mt-2 text-xs text-muted-foreground flex flex-wrap items-center gap-2">
                  {newTaskPriority !== 'none' && (
                    <span className={cn('inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary')}>
                      Priority: {PRIORITY_CONFIG[newTaskPriority].label}
                    </span>
                  )}
                  {newTaskListId && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary">
                      List: {taskLists.find((l) => l.id === newTaskListId)?.name ?? '—'}
                    </span>
                  )}
                  {newTaskTagIds.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary">
                      Tags: {newTaskTagIds
                        .map((id) => tags.find((t) => t.id === id)?.name)
                        .filter((n): n is string => !!n)
                        .join(', ')}
                    </span>
                  )}
                  {newTaskRemindersEnabled && newTaskEarlyReminderMinutes != null && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-secondary">
                      Reminder: {newTaskEarlyReminderMinutes === 0 ? 'At time of event' : `${newTaskEarlyReminderMinutes}m before`}
                    </span>
                  )}
                </div>
              )}

              {/* Smart suggestions: ~ list, ! priority, # tag */}
              {suggestionTrigger === 'list' && (
                <div className="absolute start-0 end-0 mt-1 p-2 bg-popover border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
                  <p className="text-xs text-muted-foreground mb-2">Choose list</p>
                  {taskLists
                    .filter((list) => !suggestionQuery || list.name.toLowerCase().includes(suggestionQuery.toLowerCase()))
                    .map((list) => (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => {
                        setNewTaskListId(list.id);
                        stripTriggerFromTitle();
                      }}
                      className="w-full text-start text-sm px-2 py-1.5 rounded hover:bg-secondary flex items-center gap-2"
                    >
                      <div className="w-3 h-3 rounded" style={{ backgroundColor: list.color }} />
                      {list.name}
                    </button>
                  ))}
                </div>
              )}
              {suggestionTrigger === 'priority' && (
                <div className="absolute start-0 end-0 mt-1 p-2 bg-popover border border-border rounded-lg shadow-lg z-50 flex gap-2 flex-wrap">
                  <p className="text-xs text-muted-foreground w-full mb-1">Priority</p>
                  {(['high', 'medium', 'low', 'none'] as const)
                    .filter((p) => {
                      if (!suggestionQuery) return true;
                      const q = suggestionQuery.toLowerCase();
                      if (q === '1') return p === 'high';
                      if (q === '2') return p === 'medium';
                      if (q === '3') return p === 'low';
                      if (q === '4') return p === 'none';
                      return p.startsWith(q);
                    })
                    .map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setNewTaskPriority(p);
                        stripTriggerFromTitle();
                      }}
                      className={cn("px-3 py-1.5 rounded text-sm font-medium", PRIORITY_CONFIG[p].color, "bg-secondary")}
                    >
                      <Flag size={14} className="inline me-1" fill="currentColor" />
                      {PRIORITY_CONFIG[p].label}
                    </button>
                  ))}
                </div>
              )}
              {suggestionTrigger === 'tag' && (
                <div className="absolute start-0 end-0 mt-1 p-2 bg-popover border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
                  <p className="text-xs text-muted-foreground mb-2">Add tag</p>
                  {tags
                    .filter((tag) => !suggestionQuery || tag.name.toLowerCase().includes(suggestionQuery.toLowerCase()))
                    .map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => {
                        if (newTaskTagIds.includes(tag.id)) {
                          stripTriggerFromTitle();
                          return;
                        }
                        const next = [...newTaskTagIds, tag.id];
                        setNewTaskTagIds(next);
                        const lid = listIdFromTagIds(next, tags);
                        if (lid) setNewTaskListId(lid);
                        stripTriggerFromTitle();
                      }}
                      className="w-full text-start text-sm px-2 py-1.5 rounded hover:bg-secondary flex items-center gap-2"
                    >
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: tag.color }} />
                      {tag.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-2 mt-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNewTaskDate(format(new Date(), 'yyyy-MM-dd'))}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-secondary rounded-lg hover:bg-secondary/80 transition-colors"
                  >
                    <Sun size={14} /> Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTaskDate(format(addDays(new Date(), 1), 'yyyy-MM-dd'))}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-secondary rounded-lg hover:bg-secondary/80 transition-colors"
                  >
                    <ArrowRight size={14} /> Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTaskDate(format(addDays(new Date(), 7), 'yyyy-MM-dd'))}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-secondary rounded-lg hover:bg-secondary/80 transition-colors"
                  >
                    <CalendarDays size={14} /> Next Week
                  </button>
                  <button
                    type="button"
                    onClick={handleSuggestTime}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-secondary rounded-lg hover:bg-secondary/80 transition-colors text-violet-500"
                    title="Suggest the nearest free awake time slot"
                  >
                    <Wand2 size={14} /> Suggest time
                  </button>
                </div>
                {suggestedTimeLabel && (
                  <p className="text-caption text-muted-foreground -mt-1">
                    Suggested: {suggestedTimeLabel} — change the date/time below if this doesn't work.
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={newTaskDate}
                    onChange={(e) => {
                      setNewTaskDate(e.target.value);
                      setSuggestedTimeLabel(null);
                    }}
                    className="bg-secondary/50 text-sm px-3 py-1.5 rounded-lg border border-border outline-none focus:border-primary"
                  />
                   <input
                    type="time"
                    value={newTaskTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewTaskTime(val);
                      setSuggestedTimeLabel(null);
                      if (val) {
                        setNewTaskRemindersEnabled(true);
                        if (newTaskEarlyReminderMinutes === null) {
                          setNewTaskEarlyReminderMinutes(0);
                        }
                      } else {
                        setNewTaskRemindersEnabled(false);
                      }
                    }}
                    className="bg-secondary/50 text-sm px-3 py-1.5 rounded-lg border border-border outline-none focus:border-primary"
                  />
                  <input
                    type="number"
                    min={1}
                    value={newTaskDurationMinutes}
                    onChange={(e) => setNewTaskDurationMinutes(Math.max(1, Number(e.target.value || 1)))}
                    className="w-24 bg-secondary/50 text-sm px-3 py-1.5 rounded-lg border border-border outline-none focus:border-primary"
                    placeholder="Duration"
                    title="Duration in minutes"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedCreate((v) => !v)}
                    className="text-xs text-primary hover:underline"
                  >
                    {showAdvancedCreate ? 'Hide advanced options' : 'Set recurrence and reminders'}
                  </button>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Reminders</span>
                    <button
                      type="button"
                      onClick={() => setNewTaskRemindersEnabled((v) => !v)}
                      className={cn(
                        "px-2 py-1 rounded border",
                        newTaskRemindersEnabled ? "bg-primary/10 text-primary border-primary/40" : "border-border"
                      )}
                    >
                      {newTaskRemindersEnabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                </div>
                {showAdvancedCreate && (
                  <div className="space-y-2 p-2 rounded-lg border border-border/70 bg-secondary/20">
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        label="Repeat"
                        value={newTaskRecurrence}
                        onChange={(e) => setNewTaskRecurrence(e.target.value as TaskRecurrence)}
                        options={RECURRENCE_OPTIONS}
                      />
                      {newTaskRecurrence !== 'none' ? (
                        <Input
                          label="Every"
                          type="number"
                          min={1}
                          value={newTaskRecurrenceInterval}
                          onChange={(e) => setNewTaskRecurrenceInterval(Math.max(1, Number(e.target.value || 1)))}
                        />
                      ) : (
                        <div />
                      )}
                    </div>
                    {newTaskRecurrence !== 'none' && (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <Select
                            label="Ends"
                            value={newTaskRecurrenceEndType}
                            onChange={(e) => setNewTaskRecurrenceEndType(e.target.value as TaskRecurrenceEndType)}
                            options={RECURRENCE_END_OPTIONS}
                          />
                          {newTaskRecurrenceEndType === 'on_date' && (
                            <Input
                              label="Until"
                              type="date"
                              value={newTaskRecurrenceEnd}
                              onChange={(e) => setNewTaskRecurrenceEnd(e.target.value)}
                            />
                          )}
                          {newTaskRecurrenceEndType === 'after_count' && (
                            <Input
                              label="Occurrences"
                              type="number"
                              min={1}
                              value={newTaskRecurrenceCount}
                              onChange={(e) => setNewTaskRecurrenceCount(Math.max(1, Number(e.target.value || 1)))}
                            />
                          )}
                        </div>
                        {newTaskRecurrence === 'weekly' && (
                          <div>
                            <label className="text-xs text-muted-foreground">Repeat on</label>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {WEEKDAY_OPTIONS.map((d) => {
                                const selected = newTaskRecurrenceDays.includes(d.value);
                                return (
                                  <button
                                    key={d.value}
                                    type="button"
                                    onClick={() => {
                                      setNewTaskRecurrenceDays((prev) =>
                                        prev.includes(d.value)
                                          ? prev.filter((x) => x !== d.value)
                                          : [...prev, d.value].sort((a, b) => a - b)
                                      );
                                    }}
                                    className={cn(
                                      "px-2 py-1 text-xs rounded border",
                                      selected ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-secondary"
                                    )}
                                  >
                                    {d.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {recurrencePreview.length > 0 && (
                          <div className="text-xs text-muted-foreground">
                            <span className="font-medium">Next:</span> {recurrencePreview.join(' · ')}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-2 relative">
                  {/* Priority Selector - Cycle on click */}
                  <button
                    type="button"
                    onClick={() => {
                      const priorities: TaskPriority[] = ['none', 'low', 'medium', 'high'];
                      const nextIdx = (priorities.indexOf(newTaskPriority) + 1) % priorities.length;
                      setNewTaskPriority(priorities[nextIdx]);
                    }}
                    className={cn(
                      "p-1.5 rounded transition-colors",
                      newTaskPriority === 'none' ? "text-muted-foreground hover:bg-secondary" : PRIORITY_CONFIG[newTaskPriority].color + " bg-secondary"
                    )}
                    title={`Priority: ${newTaskPriority}`}
                  >
                    <Flag size={16} fill={newTaskPriority !== 'none' ? 'currentColor' : 'none'} />
                  </button>

                  {/* Tag Selector */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsTagSelectorOpen(!isTagSelectorOpen)}
                      className={cn(
                        "p-1.5 rounded transition-colors flex items-center gap-1",
                        newTaskTagIds.length > 0 ? "text-primary bg-secondary" : "text-muted-foreground hover:bg-secondary"
                      )}
                      title="Tags"
                    >
                      <TagIcon size={16} />
                      {newTaskTagIds.length > 0 && <span className="text-caption font-bold">{newTaskTagIds.length}</span>}
                    </button>

                    {isTagSelectorOpen && (
                      <div className="absolute top-full start-0 mt-2 w-48 p-2 bg-popover border border-border rounded-lg shadow-lg z-50 flex flex-col gap-1 max-h-48 overflow-y-auto">
                        {tags.length === 0 ? (
                          <span className="text-xs text-muted-foreground p-2">No tags available</span>
                        ) : (
                          tags.map(tag => (
                            <button
                              key={tag.id}
                              type="button"
                              onClick={() => {
                                const next = newTaskTagIds.includes(tag.id)
                                  ? newTaskTagIds.filter((id) => id !== tag.id)
                                  : [...newTaskTagIds, tag.id];
                                setNewTaskTagIds(next);
                                const lid = listIdFromTagIds(next, tags);
                                if (lid) setNewTaskListId(lid);
                              }}
                              className={cn(
                                "text-xs text-start px-2 py-1.5 rounded hover:bg-secondary transition-colors flex items-center gap-2",
                                newTaskTagIds.includes(tag.id) && "bg-secondary font-medium"
                              )}
                            >
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: tag.color }} />
                              {tag.name}
                              {newTaskTagIds.includes(tag.id) && <Check size={12} className="ms-auto" />}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsAddingTask(false);
                      setNewTaskTitle('');
                      setNewTaskDate('');
                      setNewTaskTime('');
                      setNewTaskPriority('none');
                      setNewTaskTagIds([]);
                      setNewTaskListId(null);
                      setNewTaskRecurrence('none');
                      setNewTaskRecurrenceInterval(1);
                      setNewTaskRecurrenceEndType('never');
                      setNewTaskRecurrenceEnd('');
                      setNewTaskRecurrenceCount(5);
                      setNewTaskRecurrenceDays([]);
                      setNewTaskRemindersEnabled(false);
                      setNewTaskEarlyReminderMinutes(null);
                      setParseHints([]);
                      setShowAdvancedCreate(false);
                      setSuggestionTrigger(null);
                      setSuggestionQuery('');
                      setIsTagSelectorOpen(false);
                      setHighlightedDate(undefined);
                      setHighlightedTime(undefined);
                    }}
                  >
                    Cancel
                  </Button>
                  <AddButton type="submit" disabled={!newTaskTitle.trim()} label="Add task" />
                </div>
              </div>
            </form>
          )}

          {displayMode === 'board' ? (
            <TaskKanbanBoard
              tasks={searchedTasks}
              taskLists={taskLists}
              tags={tags}
              formatDueDate={formatDueDate}
              onToggle={handleTaskToggle}
              onEdit={handleEditTask}
              onDelete={(task) => deleteTask.mutate(task.id)}
              onMarkWontDo={handleMarkWontDo}
              onMoveToList={(task, listId) => updateTask.mutate({ id: task.id, data: { list_id: listId ?? undefined } })}
              onSetDueDate={(task, dueDate) => updateTask.mutate({ id: task.id, data: { due_date: dueDate ?? undefined } })}
              onSetPriority={(task, priority) => updateTask.mutate({ id: task.id, data: { priority } })}
            />
          ) : displayMode === 'gantt' ? (
            <TaskGanttChart tasks={searchedTasks} taskLists={taskLists} onEdit={handleEditTask} />
          ) : (
          <>
          {/* Tasks - swipe left for Done / +1h / Delete on mobile */}
          <div className="space-y-2 lg:space-y-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-2.5 lg:items-start">
            {mainTasksToRender.map((task) => {
              const isHabitTask = task.id.startsWith('habit-');
              return (
                <SwipeableRow
                  key={task.id}
                  onDone={() => handleTaskToggle(task)}
                  onWontDo={isHabitTask ? undefined : () => handleMarkWontDo(task)}
                  onPostpone={isHabitTask ? undefined : () => handlePostponeTask(task)}
                  onDelete={isHabitTask ? undefined : () => deleteTask.mutate(task.id)}
                  showPostpone={!isHabitTask && !!(task.due_date || task.due_time)}
                >
                  <TaskItem
                    task={task}
                    tags={tags}
                    onToggle={() => handleTaskToggle(task)}
                    onEdit={() => {
                      if (!isHabitTask) handleEditTask(task);
                    }}
                    onDelete={() => {
                      if (!isHabitTask) deleteTask.mutate(task.id);
                    }}
                    onWontDo={() => {
                      if (!isHabitTask) handleMarkWontDo(task);
                    }}
                    formatDueDate={formatDueDate}
                    onToggleSubtask={(subtaskId) => toggleTask.mutate(subtaskId)}
                    isSelectionMode={isSelectionMode}
                    isSelected={selectedTaskIds.has(task.id)}
                    onSelect={handleToggleTaskSelection}
                  />
                </SwipeableRow>
              );
            })}
          </div>

          {/* Completed section */}
          {activeView !== 'completed' && activeView !== 'wontdo' && completedDisplayTasks.length > 0 && (
            <div className="mt-6">
              <button
                onClick={() => setShowCompleted(!showCompleted)}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {showCompleted ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <span>Completed ({completedTasksToRender.length})</span>
              </button>
              {showCompleted && (
                <div className="mt-2 space-y-2 lg:space-y-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-2.5 lg:items-start">
                  {completedTasksToRender.slice(0, 10).map((task) => {
                    const isHabitTask = task.id.startsWith('habit-');
                    return (
                      <SwipeableRow
                        key={task.id}
                        onDone={() => handleTaskToggle(task)}
                        onWontDo={isHabitTask ? undefined : () => handleMarkWontDo(task)}
                        onDelete={isHabitTask ? undefined : () => deleteTask.mutate(task.id)}
                        showPostpone={false}
                      >
                        <TaskItem
                          task={task}
                          tags={tags}
                          onToggle={() => handleTaskToggle(task)}
                          onEdit={() => {
                            if (!isHabitTask) handleEditTask(task);
                          }}
                          onDelete={() => {
                            if (!isHabitTask) deleteTask.mutate(task.id);
                          }}
                          onWontDo={() => {
                            if (!isHabitTask) handleMarkWontDo(task);
                          }}
                          formatDueDate={formatDueDate}
                          onToggleSubtask={(subtaskId) => toggleTask.mutate(subtaskId)}
                          isSelectionMode={isSelectionMode}
                          isSelected={selectedTaskIds.has(task.id)}
                          onSelect={handleToggleTaskSelection}
                        />
                      </SwipeableRow>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Won't do section */}
          {activeView !== 'wontdo' && wontDoTasksToRender.length > 0 && (
            <div className="mt-6">
              <button
                onClick={() => setShowWontDo(!showWontDo)}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {showWontDo ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <span>Won't do ({wontDoTasksToRender.length})</span>
              </button>
              {showWontDo && (
                <div className="mt-2 space-y-2 opacity-70 lg:space-y-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-2.5 lg:items-start">
                  {wontDoTasksToRender.slice(0, 20).map((task) => {
                    const isHabitTask = task.id.startsWith('habit-');
                    return (
                      <SwipeableRow
                        key={task.id}
                        onDone={() => handleTaskToggle(task)}
                        onWontDo={undefined}
                        onDelete={isHabitTask ? undefined : () => deleteTask.mutate(task.id)}
                        showPostpone={false}
                      >
                        <TaskItem
                          task={task}
                          tags={tags}
                          onToggle={() => handleTaskToggle(task)}
                          onEdit={() => {
                            if (!isHabitTask) handleEditTask(task);
                          }}
                          onDelete={() => {
                            if (!isHabitTask) deleteTask.mutate(task.id);
                          }}
                          onWontDo={() => {
                            if (!isHabitTask) handleMarkWontDo(task);
                          }}
                          formatDueDate={formatDueDate}
                          onToggleSubtask={(subtaskId) => toggleTask.mutate(subtaskId)}
                          isSelectionMode={isSelectionMode}
                          isSelected={selectedTaskIds.has(task.id)}
                          onSelect={handleToggleTaskSelection}
                        />
                      </SwipeableRow>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Empty state */}
          {mainTasksToRender.length === 0 && (activeView !== 'completed' || wontDoTasksToRender.length === 0) && (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground space-y-3">
              <CheckCircle2 size={44} className="opacity-20" />
              <div className="space-y-1">
                <p className="text-lg font-medium text-foreground">
                  {searchQueryNormalized
                    ? 'No matching tasks'
                    : activeView === 'completed' ? 'No completed tasks' : activeView === 'wontdo' ? "No won't-do tasks" : 'Clear slate'}
                </p>
                <p className="text-sm max-w-sm">
                  {searchQueryNormalized
                    ? `No tasks match "${searchQuery.trim()}"`
                    : activeView === 'completed' || activeView === 'wontdo'
                      ? 'No tasks to show'
                      : 'Add your first priority and anchor it between today’s prayers.'}
                </p>
              </div>
              {!searchQueryNormalized && activeView !== 'completed' && activeView !== 'wontdo' && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Button
                    size="sm"
                    onClick={() => {
                      setIsAddingTask(true);
                      requestAnimationFrame(() => quickAddRef.current?.focus());
                    }}
                  >
                    + New Task
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.dispatchEvent(new CustomEvent('lifeos:openBrainDump'))}
                  >
                    Brain Dump (Alt+B)
                  </Button>
                </div>
              )}
            </div>
          )}
          </>
          )}
        </div>
      </main>

      {/* Task Details — full-height bottom sheet (edit existing or new task) */}
      <DetailsSheet
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          if (!selectedTask) setSelectedTask(null);
        }}
        onConfirm={handleDetailsSave}
        title="Details"
        confirmDisabled={!editForm.title?.trim()}
      >
        <TaskDetailsContent
          form={editForm}
          setForm={setEditForm}
          taskLists={taskLists}
          tags={tags}
          subtasks={subtasks}
          onAddSubtask={(title) => createSubtask.mutate({ parentId: selectedTask!.id, title })}
          onToggleSubtask={(subtask) => toggleTask.mutate(subtask.id)}
          onDeleteSubtask={(id) => deleteTask.mutate(id)}
          recurrenceOptions={RECURRENCE_OPTIONS}
          recurrenceEndOptions={RECURRENCE_END_OPTIONS}
          weekdayOptions={WEEKDAY_OPTIONS}
        />
      </DetailsSheet>

      {/* New List Modal */}
      <Modal
        isOpen={isListModalOpen}
        onClose={() => {
          setIsListModalOpen(false);
          setEditingListId(null);
        }}
        title={editingListId ? 'Edit List' : 'New List'}
      >
        <div className="space-y-4">
          <Input
            label="Name"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="List name"
          />
          <div>
            <label className="text-sm font-medium text-muted-foreground">Color</label>
            <div className="flex gap-2 mt-2">
              {['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#6b7280'].map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewListColor(color)}
                  className={cn(
                    "w-8 h-8 rounded-full transition-transform",
                    newListColor === color && "ring-2 ring-offset-2 ring-offset-background ring-foreground scale-110"
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setIsListModalOpen(false);
                setEditingListId(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateList}
              disabled={!newListName.trim() || createTaskList.isPending || updateTaskList.isPending}
            >
              {editingListId ? 'Save' : 'Create'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* New Tag Modal */}
      <Modal
        isOpen={isTagModalOpen}
        onClose={() => {
          setIsTagModalOpen(false);
          setEditingTagId(null);
          setNewTagDefaultListId(null);
        }}
        title={editingTagId ? 'Edit Tag' : 'New Tag'}
      >
        <div className="space-y-4">
          <Input
            label="Name"
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            placeholder="Tag name"
          />
          <div>
            <label className="text-sm font-medium text-muted-foreground">Color</label>
            <div className="flex gap-2 mt-2">
              {['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#6b7280'].map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewTagColor(color)}
                  className={cn(
                    "w-8 h-8 rounded-full transition-transform",
                    newTagColor === color && "ring-2 ring-offset-2 ring-offset-background ring-foreground scale-110"
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <Select
            label="Default list when this tag is selected"
            value={newTagDefaultListId ?? ''}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              setNewTagDefaultListId(e.target.value ? e.target.value : null)
            }
            options={[
              { value: '', label: 'None' },
              ...(taskLists ?? []).map((l) => ({ value: l.id, label: l.name })),
            ]}
          />
          <p className="text-xs text-muted-foreground -mt-2">
            New tasks pick this list when you add the tag (first tag with a default wins).
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setIsTagModalOpen(false);
                setEditingTagId(null);
                setNewTagDefaultListId(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateTag}
              disabled={!newTagName.trim() || createTag.isPending || updateTag.isPending}
            >
              {editingTagId ? 'Save' : 'Create'}
            </Button>
          </div>
        </div>
      </Modal>
      <ConfirmSheet
        isOpen={!!listToDeleteId}
        title="Delete List"
        message="Delete this list? Tasks will be kept and moved out of the list."
        confirmLabel="Delete"
        onCancel={() => setListToDeleteId(null)}
        onConfirm={() => {
          if (!listToDeleteId) return;
          deleteTaskList.mutate(listToDeleteId, {
            onSuccess: () => {
              if (activeView === 'list' && activeListId === listToDeleteId) {
                setActiveView('today');
                setActiveListId(null);
              }
              setListToDeleteId(null);
            },
          });
        }}
        isLoading={deleteTaskList.isPending}
      />
      <ConfirmSheet
        isOpen={!!tagToDeleteId}
        title="Delete Tag"
        message="Delete this tag? It will be removed from all tasks."
        confirmLabel="Delete"
        onCancel={() => setTagToDeleteId(null)}
        onConfirm={() => {
          if (!tagToDeleteId) return;
          deleteTag.mutate(tagToDeleteId, {
            onSuccess: () => {
              if (activeView === 'tag' && activeTagId === tagToDeleteId) {
                setActiveView('today');
                setActiveTagId(null);
              }
              setTagToDeleteId(null);
            },
          });
        }}
        isLoading={deleteTag.isPending}
      />
      <ShareModal
        isOpen={shareListModalOpen}
        onClose={() => {
          setShareListModalOpen(false);
          setShareListTarget(null);
        }}
        title={`Share List: ${shareListTarget?.name || ''}`}
        entityName={shareListTarget?.name || ''}
        entityType="list"
        sharedWith={shareListTarget?.shared_with || []}
        onShare={handleShareList}
        onUnshare={handleUnshareList}
      />
      <TaskSimilarityMergeModal
        isOpen={similarityModalOpen}
        onClose={() => {
          setSimilarityModalOpen(false);
          setPendingDraftTaskPayload(null);
        }}
        newDraftTask={{
          title: pendingDraftTaskPayload?.title || newTaskTitle,
          description: pendingDraftTaskPayload?.description ?? undefined,
          due_date: pendingDraftTaskPayload?.due_date,
          due_time: pendingDraftTaskPayload?.due_time,
          priority: pendingDraftTaskPayload?.priority,
          list_id: pendingDraftTaskPayload?.list_id,
          tag_ids: pendingDraftTaskPayload?.tag_ids,
        }}
        matches={similarityMatches}
        taskLists={taskLists}
        tags={tags}
        onMergeIntoExisting={handleMergeTaskWithExisting}
        onAddAsSubtask={handleAddDraftAsSubtask}
        onKeepBothCreate={() => {
          if (pendingDraftTaskPayload) {
            executeDirectTaskCreation(pendingDraftTaskPayload);
          }
        }}
      />

      {/* Smart Unscheduled Tasks Scheduler Modal */}
      <Modal
        isOpen={isSmartScheduleModalOpen}
        onClose={() => {
          setIsSmartScheduleModalOpen(false);
          setSmartSchedulePlan([]);
        }}
        title={
          smartScheduleMode === 'selected'
            ? `Reorganize Selected Tasks (${selectedTasks.length})`
            : smartScheduleMode === 'reorganize'
            ? "Reorganize This Week's Tasks"
            : "Smart Schedule Unscheduled Tasks"
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-1 bg-secondary/60 p-0.5 rounded-lg text-caption">
            {selectedTasks.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSmartScheduleMode('selected');
                  setSmartSchedulePlan(generatePlanForMode('selected', smartScheduleHorizon));
                }}
                className={cn(
                  "flex-1 px-2.5 py-1.5 rounded-md transition-colors",
                  smartScheduleMode === 'selected' ? "bg-card font-semibold shadow-xs text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                Selected ({selectedTasks.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSmartScheduleMode('unscheduled');
                setSmartSchedulePlan(generatePlanForMode('unscheduled', smartScheduleHorizon));
              }}
              className={cn(
                "flex-1 px-2.5 py-1.5 rounded-md transition-colors",
                smartScheduleMode === 'unscheduled' ? "bg-card font-semibold shadow-xs text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Schedule Unscheduled
            </button>
            <button
              type="button"
              onClick={() => {
                setSmartScheduleMode('reorganize');
                setSmartSchedulePlan(generatePlanForMode('reorganize', smartScheduleHorizon));
              }}
              className={cn(
                "flex-1 px-2.5 py-1.5 rounded-md transition-colors",
                smartScheduleMode === 'reorganize' ? "bg-card font-semibold shadow-xs text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Reorganize This Week
            </button>
          </div>

          <div className="p-3 rounded-xl bg-secondary/30 border border-border/70 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wand2 size={16} className="text-primary" />
                <span className="text-xs font-semibold">
                  {smartScheduleMode === 'selected'
                    ? `${selectedTasks.length} Selected Task${selectedTasks.length === 1 ? '' : 's'}`
                    : smartScheduleMode === 'reorganize'
                    ? `${currentWeekScheduledTasks.length} Scheduled Task${currentWeekScheduledTasks.length === 1 ? '' : 's'} This Week`
                    : `${unscheduledTasks.length} Unscheduled Task${unscheduledTasks.length === 1 ? '' : 's'}`}
                </span>
              </div>
              <div className="flex items-center gap-1 bg-secondary/60 p-0.5 rounded-lg text-caption">
                <button
                  type="button"
                  onClick={() => {
                    setSmartScheduleHorizon('week');
                    setSmartSchedulePlan(generatePlanForMode(smartScheduleMode, 'week'));
                  }}
                  className={cn(
                    "px-2 py-0.5 rounded-md transition-colors",
                    smartScheduleHorizon === 'week' ? "bg-card font-semibold shadow-xs text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {smartScheduleMode === 'unscheduled' ? 'This Week' : 'Stretch Over Week'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSmartScheduleHorizon('month');
                    setSmartSchedulePlan(generatePlanForMode(smartScheduleMode, 'month'));
                  }}
                  className={cn(
                    "px-2 py-0.5 rounded-md transition-colors",
                    smartScheduleHorizon === 'month' ? "bg-card font-semibold shadow-xs text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {smartScheduleMode === 'unscheduled' ? 'Month' : 'Stretch Over Month'}
                </button>
              </div>
            </div>
            <p className="text-caption text-muted-foreground leading-relaxed">
              {smartScheduleMode === 'selected'
                ? "Re-spreads selected tasks evenly across the selected horizon into awake time slots, avoiding other tasks and calendar events."
                : smartScheduleMode === 'reorganize'
                ? "Re-spreads tasks already scheduled for this week evenly across the selected horizon, avoiding your other tasks and calendar events."
                : `Finds conflict-free awake time slots based on your sleep stats (sleep bedtime: ${avgBedtimeMinutes !== null ? `${Math.floor(avgBedtimeMinutes / 60)}:${String(avgBedtimeMinutes % 60).padStart(2, '0')}` : 'default 11:30 PM'}), avoiding existing tasks and calendar events with automatic breathing room buffers.`}
            </p>
          </div>

          {(smartScheduleMode === 'selected' ? selectedTasks.length === 0 : smartScheduleMode === 'reorganize' ? currentWeekScheduledTasks.length === 0 : unscheduledTasks.length === 0) ? (
            <div className="py-8 text-center text-muted-foreground text-sm">
              <CheckCircle2 size={36} className="mx-auto mb-2 text-emerald-500/60" />
              {smartScheduleMode === 'selected' ? (
                <>
                  <p className="font-medium">No tasks selected.</p>
                  <p className="text-xs mt-1">Select one or more tasks to reorganize them into open time slots.</p>
                </>
              ) : smartScheduleMode === 'reorganize' ? (
                <>
                  <p className="font-medium">No scheduled tasks this week.</p>
                  <p className="text-xs mt-1">There's nothing currently scheduled for this week to reorganize.</p>
                </>
              ) : (
                <>
                  <p className="font-medium">All tasks are scheduled!</p>
                  <p className="text-xs mt-1">There are no unscheduled active tasks waiting in your queue.</p>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-2 max-h-[45vh] overflow-y-auto pe-1">
              <span className="text-caption font-bold text-muted-foreground block">
                Proposed Schedule Distribution ({smartSchedulePlan.length})
              </span>
              {smartSchedulePlan.map((planItem, idx) => (
                <div
                  key={planItem.task.id || idx}
                  className="p-2.5 rounded-lg border border-border bg-card/60 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground truncate">{planItem.task.title}</p>
                    <div className="flex items-center gap-2 mt-0.5 text-muted-foreground text-caption">
                      <span className="inline-flex items-center gap-1 text-primary">
                        <CalendarIcon size={12} /> {planItem.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted-foreground/80 bg-secondary/80 px-1.5 py-0.5 rounded text-caption">
                        <Clock size={10} /> {planItem.durationMinutes >= 60 ? `${planItem.durationMinutes / 60}h` : `${planItem.durationMinutes}m`}
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded text-caption bg-emerald-500/10 text-emerald-500 font-medium shrink-0">
                    Conflict-free
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              variant="ghost"
              onClick={() => {
                setIsSmartScheduleModalOpen(false);
                setSmartSchedulePlan([]);
              }}
              disabled={isSmartScheduling}
            >
              Cancel
            </Button>
            <Button
              onClick={handleApplySmartSchedule}
              disabled={smartSchedulePlan.length === 0 || isSmartScheduling}
              className="gap-1.5"
            >
              {isSmartScheduling ? (
                <Spinner size="xs" decorative />
              ) : (
                <Sparkles size={14} className="text-primary" />
              )}
              {isSmartScheduling
                ? (smartScheduleMode === 'unscheduled' ? "Scheduling..." : "Reorganizing...")
                : `${smartScheduleMode === 'unscheduled' ? 'Apply Schedule' : 'Reorganize'} (${smartSchedulePlan.length})`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Batch Move to List Modal */}
      <Modal
        isOpen={isBatchMoveOpen}
        onClose={() => setIsBatchMoveOpen(false)}
        title={`Move ${selectedTaskIds.size} Tasks to List`}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Select destination list:</p>
          <div className="space-y-1 max-h-60 overflow-y-auto">
            <button
              type="button"
              onClick={() => handleBatchMoveList(null)}
              className="w-full text-start px-3 py-2 rounded-lg hover:bg-secondary flex items-center gap-2 text-sm"
            >
              <div className="w-3 h-3 rounded bg-zinc-400" />
              <span>No List (Inbox)</span>
            </button>
            {taskLists.map((list) => (
              <button
                key={list.id}
                type="button"
                onClick={() => handleBatchMoveList(list.id)}
                className="w-full text-start px-3 py-2 rounded-lg hover:bg-secondary flex items-center gap-2 text-sm"
              >
                <div className="w-3 h-3 rounded" style={{ backgroundColor: list.color }} />
                <span>{list.name}</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Batch Add Tag Modal */}
      <Modal
        isOpen={isBatchTagOpen}
        onClose={() => setIsBatchTagOpen(false)}
        title={`Add Tag to ${selectedTaskIds.size} Tasks`}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Select tag to attach:</p>
          <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto">
            {tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() => handleBatchAddTag(tag.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-border hover:border-foreground/40 transition-colors"
                style={{ backgroundColor: `${tag.color}15`, color: tag.color }}
              >
                <TagIcon size={12} />
                <span>{tag.name}</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Batch Delete Confirmation */}
      <ConfirmSheet
        isOpen={isBatchDeleteConfirmOpen}
        title="Delete Selected Tasks"
        message={`Are you sure you want to permanently delete ${selectedTaskIds.size} selected tasks? This action cannot be undone.`}
        confirmLabel="Delete All"
        onCancel={() => setIsBatchDeleteConfirmOpen(false)}
        onConfirm={handleBatchDelete}
        isLoading={isBatchProcessing}
      />
    </div>
  );
}

interface TaskItemProps {
  task: Task;
  tags: Tag[];
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onWontDo: () => void;
  formatDueDate: (task: Task) => { text: string; className: string };
  onToggleSubtask?: (subtaskId: string) => void;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onSelect?: (taskId: string) => void;
}

function TaskItem({ task, tags, onToggle, onEdit, onDelete, onWontDo, formatDueDate, onToggleSubtask, isSelectionMode, isSelected, onSelect }: TaskItemProps) {
  const showCreatedTime = useUIStore((s) => s.showTaskCreatedTime);
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const isHabit = isHabitTaskId(task?.id);
  const taskTags = Array.isArray(task?.tag_ids) ? tags.filter(t => t && task.tag_ids!.includes(t.id)) : [];
  const dueInfo = formatDueDate(task);
  const priorityConfig = (task?.priority && PRIORITY_CONFIG[task.priority]) || PRIORITY_CONFIG.none;
  const isWontDo = task?.is_wont_do ?? (task?.description || '').includes(WONT_DO_MARKER);

  const subtasks = task?.subtasks || [];
  const hasSubtasks = subtasks.length > 0;
  const completedCount = subtasks.filter((s) => s.is_completed).length;
  const totalCount = subtasks.length;
  const percentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div
      className={cn(
        "task-item group flex flex-col rounded-xl border p-3 sm:p-3.5 transition-all duration-200",
        // Fixed card height keeps the lg:grid layout visually consistent regardless of how much
        // content a given task has (title length, tag count, due date, subtasks). Content that
        // doesn't fit is truncated/clipped rather than growing the card. Expanding subtasks is a
        // deliberate user action, so the card is allowed to grow past the fixed height for that.
        !(isExpanded && hasSubtasks) && "lg:h-[84px] lg:overflow-hidden",
        task?.is_completed
          ? "opacity-60 border-primary/15 bg-primary/[0.04]"
          : "border-border/60 bg-card hover:border-border hover:bg-card/80 shadow-sm hover:shadow-md"
      )}
    >
      <div
        className="flex items-start gap-3 cursor-pointer"
        onClick={() => {
          if (isSelectionMode && onSelect && !isHabit) {
            onSelect(task.id);
            return;
          }
          if (!isHabit) {
            onEdit();
          }
        }}
      >
        {isSelectionMode && !isHabit ? (
          <button
            type="button"
            data-haptic="selection"
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.(task.id);
            }}
            className={cn(
              "relative mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border-2 transition-all duration-200",
              isSelected
                ? "border-primary bg-primary text-white shadow-sm"
                : "border-muted-foreground/30 bg-background/80 hover:border-primary/50"
            )}
          >
            {isSelected && <Check size={16} strokeWidth={3} />}
          </button>
        ) : (
          <button
            data-haptic="complete"
            data-haptic-checked={!!task?.is_completed}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            className={cn(
              "relative mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              task?.is_completed
                ? "border-primary bg-primary shadow-inner shadow-primary/20"
                : "border-muted-foreground/25 bg-background/80 shadow-sm hover:border-primary/50 hover:bg-accent/40 active:scale-95"
            )}
          >
          <svg
            className={cn(
              "task-checkmark",
              task?.is_completed && "task-checkmark--active"
            )}
            viewBox="0 0 16 16"
          >
            <path
              className="task-checkmark__check"
              d="M4 8.5 7 11 12 5"
              fill="none"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap lg:flex-nowrap lg:overflow-hidden">
            <div className="min-w-0 flex-1">
              <MarqueeTitle
                title={task?.title || ''}
                className={cn(
                  "font-medium",
                  task?.is_completed && "line-through text-muted-foreground"
                )}
              />
            </div>
            {isHabit && (
              <Flame size={14} className="text-purple-500" />
            )}
            {task?.priority !== 'none' && priorityConfig?.icon && (
              <priorityConfig.icon size={14} className={priorityConfig.color} />
            )}
            {task?.recurrence !== 'none' && !isHabit && (
              <Repeat size={14} className="text-muted-foreground" />
            )}
            {isWontDo && (
              <span className="text-caption px-1.5 py-0.5 rounded bg-zinc-500/20 text-zinc-400">Won't do</span>
            )}
            {hasSubtasks && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsExpanded(!isExpanded);
                }}
                className="text-caption px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold shrink-0 hover:bg-primary/20 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>{completedCount}/{totalCount} ({percentage}%)</span>
                {isExpanded ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
              </button>
            )}
          </div>

          {hasSubtasks && (
            <div className="w-full bg-secondary/60 rounded-full h-1 mt-1.5 overflow-hidden">
              <div 
                className="bg-primary h-full transition-all duration-300 rounded-full" 
                style={{ width: `${percentage}%` }}
              />
            </div>
          )}

          <div className="flex items-center gap-2 mt-1.5 flex-wrap lg:flex-nowrap lg:overflow-hidden">
            {dueInfo.text && (
              <span className={cn("text-xs flex items-center gap-1 shrink-0", dueInfo.className)}>
                <CalendarIcon size={12} />
                {dueInfo.text}
                {task?.due_time && ` ${formatTime12h(task.due_time)}`}
              </span>
            )}
            {taskTags.slice(0, 2).map((tag) => (
              <span
                key={tag.id}
                className="text-xs px-1.5 py-0.5 rounded shrink-0"
                style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
              >
                {tag.name}
              </span>
            ))}
            {taskTags.length > 2 && (
              <span className="text-xs px-1.5 py-0.5 rounded bg-secondary/60 text-muted-foreground shrink-0">
                +{taskTags.length - 2}
              </span>
            )}
            {showCreatedTime && task?.created_at && !isHabit && (() => {
              try {
                const d = new Date(task.created_at);
                if (isNaN(d.getTime())) return null;
                const timeStr = isToday(d) ? format(d, 'h:mm a') : format(d, 'MMM d');
                const titleStr = `Created ${format(d, 'yyyy-MM-dd HH:mm')}`;
                return (
                  <span
                    className="text-caption text-muted-foreground/80 flex items-center gap-1 shrink-0 ms-auto"
                    title={titleStr}
                  >
                    <Clock size={11} className="opacity-70" />
                    <span>{timeStr}</span>
                  </span>
                );
              } catch {
                return null;
              }
            })()}
          </div>
        </div>

        {!isHabit && (
          <div className="flex items-center gap-1 md:opacity-0 md:group-hover:opacity-100 transition-all">
            <button
              onClick={(e) => {
                e.stopPropagation();
                void navigator.clipboard.writeText(task.title).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                });
              }}
              className={cn(
                "p-1.5 rounded transition-all",
                copied
                  ? "text-green-500"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              )}
              title="Copy title"
            >
              <Copy size={14} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onWontDo();
              }}
              className="p-1.5 rounded hover:bg-zinc-500/20 text-muted-foreground hover:text-zinc-300 transition-all"
              title="Mark as won't do"
            >
              <CircleSlash2 size={14} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="p-1.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-all"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {isExpanded && hasSubtasks && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden w-full"
          >
            <div 
              className="mt-3 ps-14 pe-2 space-y-2 border-t border-border/30 pt-3"
              onClick={(e) => e.stopPropagation()}
            >
              {subtasks.map((subtask) => (
                <div key={subtask.id} className="flex items-center gap-2.5 py-1 text-sm text-foreground">
                  <button
                    type="button"
                    data-haptic="complete"
                    data-haptic-checked={!!subtask.is_completed}
                    onClick={() => onToggleSubtask?.(subtask.id)}
                    className={cn(
                      "w-4.5 h-4.5 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer",
                      subtask.is_completed
                        ? "bg-green-500 border-green-500 text-white"
                        : "border-muted-foreground/30 hover:border-foreground/50"
                    )}
                  >
                    {subtask.is_completed && <Check size={11} strokeWidth={3} />}
                  </button>
                  <span className={cn("text-xs font-medium", subtask.is_completed && "line-through text-muted-foreground")}>
                    {subtask.title || 'Untitled Subtask'}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Drag payload for the Kanban board. Kept distinct from WeeklyPlanner's 'application/lifeos-item'
// mime type so a task card dragged here is never misread by an unrelated drop target elsewhere.
const KANBAN_DRAG_MIME = 'application/lifeos-kanban-task';

type KanbanGroupBy = 'list' | 'due' | 'priority';

/** Columns a task can land in, across every grouping mode. 'wontdo'/'done' are cross-cutting
 * status columns present in every mode; the rest are specific to whichever grouping is active. */
type KanbanColumnId =
  | 'unsorted' | `list-${string}`
  | 'overdue' | 'due-today' | 'due-tomorrow' | 'due-week' | 'due-later' | 'due-none'
  | 'priority-high' | 'priority-medium' | 'priority-low' | 'priority-none'
  | 'done' | 'wontdo';

interface TaskKanbanBoardProps {
  tasks: Task[];
  taskLists: TaskList[];
  tags: Tag[];
  formatDueDate: (task: Task) => { text: string; className: string };
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onMarkWontDo: (task: Task) => void;
  onMoveToList: (task: Task, listId: string | null) => void;
  onSetDueDate: (task: Task, dueDate: string | null) => void;
  onSetPriority: (task: Task, priority: TaskPriority) => void;
}

const KANBAN_GROUP_OPTIONS: { id: KanbanGroupBy; label: string }[] = [
  { id: 'list', label: 'List' },
  { id: 'due', label: 'Due date' },
  { id: 'priority', label: 'Priority' },
];

function TaskKanbanBoard({ tasks, taskLists, tags, formatDueDate, onToggle, onEdit, onDelete, onMarkWontDo, onMoveToList, onSetDueDate, onSetPriority }: TaskKanbanBoardProps) {
  const [dragOverColumn, setDragOverColumn] = useState<KanbanColumnId | null>(null);
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<KanbanGroupBy>('list');

  const sortedLists = [...taskLists].sort((a, b) => a.sort_order - b.sort_order);
  const activeTasks = tasks.filter((t) => !t.is_completed && !t.is_wont_do);

  const getDueBucket = (task: Task): 'overdue' | 'due-today' | 'due-tomorrow' | 'due-week' | 'due-later' | 'due-none' => {
    if (!task.due_date) return 'due-none';
    const d = new Date(task.due_date.split('T')[0]);
    if (Number.isNaN(d.getTime())) return 'due-none';
    if (isToday(d)) return 'due-today';
    if (isPast(d)) return 'overdue';
    if (isTomorrow(d)) return 'due-tomorrow';
    const daysOut = Math.round((d.getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);
    return daysOut <= 7 ? 'due-week' : 'due-later';
  };

  const groupColumns: Array<{ id: KanbanColumnId; title: string; color?: string; tasks: Task[] }> =
    groupBy === 'list'
      ? [
          { id: 'unsorted', title: 'No List', tasks: activeTasks.filter((t) => !t.list_id) },
          ...sortedLists.map((list) => ({
            id: `list-${list.id}` as KanbanColumnId,
            title: list.name,
            color: list.color,
            tasks: activeTasks.filter((t) => t.list_id === list.id),
          })),
        ]
      : groupBy === 'due'
      ? [
          { id: 'overdue', title: 'Overdue', color: '#ef4444', tasks: activeTasks.filter((t) => getDueBucket(t) === 'overdue') },
          { id: 'due-today', title: 'Today', color: '#3b82f6', tasks: activeTasks.filter((t) => getDueBucket(t) === 'due-today') },
          { id: 'due-tomorrow', title: 'Tomorrow', color: '#f59e0b', tasks: activeTasks.filter((t) => getDueBucket(t) === 'due-tomorrow') },
          { id: 'due-week', title: 'This Week', tasks: activeTasks.filter((t) => getDueBucket(t) === 'due-week') },
          { id: 'due-later', title: 'Later', tasks: activeTasks.filter((t) => getDueBucket(t) === 'due-later') },
          { id: 'due-none', title: 'No Due Date', tasks: activeTasks.filter((t) => getDueBucket(t) === 'due-none') },
        ]
      : [
          { id: 'priority-high', title: 'High', color: '#ef4444', tasks: activeTasks.filter((t) => t.priority === 'high') },
          { id: 'priority-medium', title: 'Medium', color: '#f59e0b', tasks: activeTasks.filter((t) => t.priority === 'medium') },
          { id: 'priority-low', title: 'Low', color: '#3b82f6', tasks: activeTasks.filter((t) => t.priority === 'low') },
          { id: 'priority-none', title: 'No Priority', tasks: activeTasks.filter((t) => !t.priority || t.priority === 'none') },
        ];

  const columns: Array<{ id: KanbanColumnId; title: string; color?: string; tasks: Task[] }> = [
    ...groupColumns,
    { id: 'wontdo', title: "Won't Do", tasks: tasks.filter((t) => t.is_wont_do) },
    { id: 'done', title: 'Done', tasks: tasks.filter((t) => t.is_completed && !t.is_wont_do) },
  ];

  // "Overdue" is a computed fact about the current date, not something a card can be assigned
  // into — dropping there wouldn't have a sensible meaning, so it's excluded as a drop target.
  const isDroppableColumn = (columnId: KanbanColumnId) => columnId !== 'overdue';

  const handleDropOnColumn = (columnId: KanbanColumnId, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverColumn(null);
    if (!isDroppableColumn(columnId)) return;
    const raw = e.dataTransfer.getData(KANBAN_DRAG_MIME);
    if (!raw) return;
    let taskId: string;
    try {
      taskId = (JSON.parse(raw) as { taskId: string }).taskId;
    } catch {
      return;
    }
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    if (columnId === 'done') {
      if (!task.is_completed) onToggle(task);
      return;
    }
    if (columnId === 'wontdo') {
      if (!task.is_wont_do) onMarkWontDo(task);
      return;
    }
    // Any other column is an active-status target: reopen the task first if it was done/won't-do.
    if (task.is_completed || task.is_wont_do) {
      onToggle(task);
    }

    if (columnId === 'unsorted' || columnId.startsWith('list-')) {
      onMoveToList(task, columnId === 'unsorted' ? null : columnId.replace(/^list-/, ''));
      return;
    }
    if (columnId.startsWith('due-')) {
      const today = new Date();
      const toDateStr = (d: Date) => format(d, 'yyyy-MM-dd');
      const dueDate =
        columnId === 'due-today' ? toDateStr(today)
        : columnId === 'due-tomorrow' ? toDateStr(addDays(today, 1))
        : columnId === 'due-week' ? toDateStr(addDays(today, 3))
        : columnId === 'due-later' ? toDateStr(addDays(today, 14))
        : null; // due-none
      onSetDueDate(task, dueDate);
      return;
    }
    if (columnId.startsWith('priority-')) {
      onSetPriority(task, columnId.replace(/^priority-/, '') as TaskPriority);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-1 mb-3">
        <span className="text-xs text-muted-foreground me-1">Group by:</span>
        <div className="flex items-center rounded-full border border-border bg-card/70 p-0.5">
          {KANBAN_GROUP_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setGroupBy(opt.id)}
              className={cn(
                "h-7 px-2.5 rounded-full text-xs font-medium transition-colors",
                groupBy === opt.id ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
              aria-pressed={groupBy === opt.id}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-4 -mx-1 px-1">
      {columns.map((col) => (
        <div
          key={col.id}
          onDragOver={(e) => {
            if (!isDroppableColumn(col.id)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (dragOverColumn !== col.id) setDragOverColumn(col.id);
          }}
          onDragLeave={() => setDragOverColumn((c) => (c === col.id ? null : c))}
          onDrop={(e) => handleDropOnColumn(col.id, e)}
          className={cn(
            "flex flex-col w-[280px] shrink-0 rounded-xl border bg-card/40 transition-colors",
            dragOverColumn === col.id ? "border-primary/50 bg-primary/[0.04]" : "border-border/60"
          )}
        >
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border/50">
            {col.color && (
              <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: col.color }} />
            )}
            <span className="text-sm font-semibold truncate">{col.title}</span>
            <span className="ms-auto text-xs text-muted-foreground bg-secondary/60 rounded-full px-1.5 py-0.5">
              {col.tasks.length}
            </span>
          </div>
          <div className="flex-1 min-h-[80px] p-2 space-y-2 overflow-y-auto max-h-[calc(100vh-260px)]">
            {col.tasks.length === 0 && (
              <div className="text-xs text-muted-foreground text-center py-6 opacity-60">Drop tasks here</div>
            )}
            {col.tasks.map((task) => {
              const isHabitTask = task.id.startsWith('habit-');
              const dueInfo = formatDueDate(task);
              const priorityConfig = (task.priority && PRIORITY_CONFIG[task.priority]) || PRIORITY_CONFIG.none;
              const taskTags = tags.filter((t) => task.tag_ids?.includes(t.id));
              return (
                <div
                  key={task.id}
                  draggable={!isHabitTask}
                  onDragStart={(e) => {
                    if (isHabitTask) {
                      e.preventDefault();
                      return;
                    }
                    setDraggingTaskId(task.id);
                    e.dataTransfer.setData(KANBAN_DRAG_MIME, JSON.stringify({ taskId: task.id }));
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => setDraggingTaskId(null)}
                  onClick={() => {
                    if (!isHabitTask) onEdit(task);
                  }}
                  className={cn(
                    "group rounded-lg border p-2.5 bg-card cursor-grab active:cursor-grabbing transition-opacity",
                    draggingTaskId === task.id ? "opacity-40" : "opacity-100",
                    task.is_completed ? "border-primary/15 bg-primary/[0.04]" : "border-border/60 hover:border-border shadow-sm"
                  )}
                >
                  <div className="flex items-start gap-2">
                    <button
                      data-haptic="complete"
                      data-haptic-checked={!!task.is_completed}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggle(task);
                      }}
                      className={cn(
                        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                        task.is_completed
                          ? "border-primary bg-primary"
                          : "border-muted-foreground/25 hover:border-primary/50"
                      )}
                    >
                      {task.is_completed && <Check size={11} strokeWidth={3} className="text-primary-foreground" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={cn("text-sm font-medium truncate", task.is_completed && "line-through text-muted-foreground")}>
                          {task.title}
                        </span>
                        {task.priority !== 'none' && priorityConfig?.icon && (
                          <priorityConfig.icon size={12} className={cn("shrink-0", priorityConfig.color)} />
                        )}
                      </div>
                      {(dueInfo.text || taskTags.length > 0) && (
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          {dueInfo.text && (
                            <span className={cn("text-caption flex items-center gap-1 shrink-0", dueInfo.className)}>
                              <CalendarIcon size={10} />
                              {dueInfo.text}
                            </span>
                          )}
                          {taskTags.slice(0, 2).map((tag) => (
                            <span
                              key={tag.id}
                              className="text-caption px-1.5 py-0.5 rounded shrink-0"
                              style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
                            >
                              {tag.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {!isHabitTask && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(task);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-all shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}

interface TaskGanttChartProps {
  tasks: Task[];
  taskLists: TaskList[];
  onEdit: (task: Task) => void;
}

/** Timeline/Gantt-style view. The Task schema only carries a single due_date (no start_date), so
 * each task renders as a single-day bar on the date it's due rather than a true multi-day span —
 * a "Gantt-lite" that's still genuinely useful for seeing load spread across a list/day grid. */
function TaskGanttChart({ tasks, taskLists, onEdit }: TaskGanttChartProps) {
  const [weekOffset, setWeekOffset] = useState(0);
  const horizonDays = 14;
  const dayColWidth = 64;

  const startDate = addDays(new Date(), weekOffset * 7);
  const days = Array.from({ length: horizonDays }, (_, i) => addDays(startDate, i));
  const dayStrs = days.map((d) => format(d, 'yyyy-MM-dd'));
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const datedTasks = tasks.filter((t) => t.due_date && !t.is_completed && !t.is_wont_do);
  const undatedCount = tasks.filter((t) => !t.due_date && !t.is_completed && !t.is_wont_do).length;

  const sortedLists = [...taskLists].sort((a, b) => a.sort_order - b.sort_order);
  const rows = [
    { id: 'unsorted', title: 'No List', color: undefined as string | undefined, tasks: datedTasks.filter((t) => !t.list_id) },
    ...sortedLists.map((l) => ({ id: l.id, title: l.name, color: l.color, tasks: datedTasks.filter((t) => t.list_id === l.id) })),
  ].filter((r) => r.tasks.length > 0);

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w - 1)}
          className="h-8 w-8 rounded-full border border-border bg-card/70 hover:bg-secondary transition-colors flex items-center justify-center"
          aria-label="Previous 2 weeks"
        >
          <ChevronRight size={14} className="rotate-180" />
        </button>
        <span className="text-sm font-medium text-muted-foreground">
          {format(startDate, 'MMM d')} – {format(addDays(startDate, horizonDays - 1), 'MMM d, yyyy')}
        </span>
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w + 1)}
          className="h-8 w-8 rounded-full border border-border bg-card/70 hover:bg-secondary transition-colors flex items-center justify-center"
          aria-label="Next 2 weeks"
        >
          <ChevronRight size={14} />
        </button>
        {weekOffset !== 0 && (
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className="text-xs text-primary hover:underline"
          >
            Today
          </button>
        )}
        {undatedCount > 0 && (
          <span className="text-xs text-muted-foreground ms-auto">
            {undatedCount} task{undatedCount > 1 ? 's' : ''} without a due date not shown
          </span>
        )}
      </div>

      <div className="overflow-x-auto border border-border/60 rounded-xl">
        <div style={{ minWidth: 160 + dayColWidth * horizonDays }}>
          <div className="flex sticky top-0 bg-card z-10 border-b border-border/50">
            <div style={{ width: 160 }} className="shrink-0 px-3 py-2 text-xs font-semibold text-muted-foreground">
              List
            </div>
            {days.map((d, i) => (
              <div
                key={dayStrs[i]}
                style={{ width: dayColWidth }}
                className={cn(
                  "shrink-0 px-1 py-2 text-center text-caption border-s border-border/30",
                  dayStrs[i] === todayStr && "bg-primary/10 text-primary font-semibold"
                )}
              >
                <div>{format(d, 'EEE')}</div>
                <div>{format(d, 'd')}</div>
              </div>
            ))}
          </div>

          {rows.map((row) => (
            <div key={row.id} className="flex border-b border-border/30 last:border-b-0">
              <div style={{ width: 160 }} className="shrink-0 px-3 py-2 flex items-center gap-1.5">
                {row.color && <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: row.color }} />}
                <span className="text-xs font-medium truncate">{row.title}</span>
              </div>
              <div className="flex-1 flex">
                {days.map((_d, i) => (
                  <div
                    key={dayStrs[i]}
                    style={{ width: dayColWidth }}
                    className={cn(
                      "shrink-0 border-s border-border/20 py-1.5 px-0.5 min-h-[34px]",
                      dayStrs[i] === todayStr && "bg-primary/[0.04]"
                    )}
                  >
                    {row.tasks
                      .filter((t) => (t.due_date || '').slice(0, 10) === dayStrs[i])
                      .map((t) => {
                        const priorityConfig = (t.priority && PRIORITY_CONFIG[t.priority]) || PRIORITY_CONFIG.none;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => onEdit(t)}
                            title={t.title}
                            className={cn(
                              "block w-full mb-1 truncate text-start text-caption px-1.5 py-1 rounded transition-colors",
                              "bg-primary/15 text-primary hover:bg-primary/25",
                              t.priority !== 'none' && priorityConfig?.color
                            )}
                          >
                            {t.title}
                          </button>
                        );
                      })}
                  </div>
                ))}
              </div>
            </div>
          ))}

          {rows.length === 0 && (
            <div className="p-6 text-center text-sm text-muted-foreground">No dated tasks in this range</div>
          )}
        </div>
      </div>
    </div>
  );
}
