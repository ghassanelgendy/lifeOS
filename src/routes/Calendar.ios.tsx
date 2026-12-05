import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, ChevronLeft, ChevronRight, Clock, MapPin, Edit2, Trash2, Repeat, CheckSquare, CalendarPlus, Copy, Link2, RefreshCw, X, Circle, Check } from 'lucide-react';
import { format, addDays, startOfMonth, endOfMonth, startOfWeek, startOfDay, endOfWeek, endOfDay, eachDayOfInterval, isSameMonth, isSameDay, isToday, addMonths, subMonths, addWeeks, subWeeks, parseISO } from 'date-fns';
import { cn } from '../lib/utils';
import { useCreateCalendarEvent, useUpdateCalendarEvent, useDeleteCalendarEvent, useExpandedCalendarEvents, useCalendarEvents, useIcalSubscriptionEvents } from '../hooks/useCalendar';
import { AddButton, Modal, Button, Input, Select, TextArea, ConfirmSheet } from '../components/ui';
import type { CalendarEvent, CreateInput, EventType, Task, TaskPriority } from '../types/schema';
import { useCreateTask, useTasks, useUpdateTask, useDeleteTask } from '../hooks/useTasks';
import { usePlanCalendar } from '../hooks/usePlanCalendar';
import { useIcalSubscriptions } from '../hooks/useIcalSubscriptions';
import { useTaskCalendarFeed } from '../hooks/useTaskCalendarFeed';
import { downloadCalendarIcs } from '../lib/calendarExport';
import type { IcalEvent } from '../lib/icalSubscribe';
import { supabase } from '../lib/supabase';
import { useUIStore } from '../stores/useUIStore';
import { HijriControls } from '../components/calendar/HijriControls';
import { hijriCell, hijriDay, hijriRange } from '../lib/hijri';

type ExtendedCalendarEvent = (CalendarEvent & {
  isRecurringInstance?: boolean;
  originalId?: string;
}) | (IcalEvent & { color?: string });

const EVENT_TYPE_COLORS: Record<EventType, string> = {
  Event: '#3b82f6',     // Blue
  Shift: '#f97316',     // Orange
  Deadline: '#ef4444',  // Red
  Reminder: '#a855f7',  // Purple
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteEventTarget, setDeleteEventTarget] = useState<ExtendedCalendarEvent | null>(null);
  const [editingEvent, setEditingEvent] = useState<ExtendedCalendarEvent | null>(null);
  const [selectedRecurrenceDays, setSelectedRecurrenceDays] = useState<number[]>([]);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deleteTaskId, setDeleteTaskId] = useState<string | null>(null);
  const [enableAsTask, setEnableAsTask] = useState(false);
  const [linkedTaskId, setLinkedTaskId] = useState<string | null>(null);
  const showTasksInCalendar = useUIStore((s) => s.calendarShowTasks);
  const setShowTasksInCalendar = useUIStore((s) => s.setCalendarShowTasks);
  const showHijri = useUIStore((s) => s.calendarShowHijri);
  const hijriOffset = useUIStore((s) => s.calendarHijriOffset);
  const language = useUIStore((s) => s.language);

  // Get calendar range based on view
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart =
    view === 'week'
      ? startOfWeek(currentDate)
      : view === 'day'
        ? startOfDay(currentDate)
        : startOfWeek(monthStart);
  const calendarEnd =
    view === 'week'
      ? endOfWeek(currentDate)
      : view === 'day'
        ? endOfDay(currentDate)
        : endOfWeek(monthEnd);

  // Get expanded events (including recurring instances)
  const events = useExpandedCalendarEvents(calendarStart, calendarEnd);
  const { data: allEvents = [] } = useCalendarEvents();
  const { subscriptionList, addUrl: addIcalUrl, removeUrl: removeIcalUrl, replaceUrls: replaceIcalUrls, setColor: setIcalColor, setName: setIcalName } = useIcalSubscriptions();
  const { data: icalEvents = [] } = useIcalSubscriptionEvents(calendarStart, calendarEnd, subscriptionList);
  const {
    feed: taskCalendarFeed,
    feedUrl: taskCalendarFeedUrl,
    resetToken: resetTaskCalendarFeedToken,
    updateFeed: updateTaskCalendarFeed,
    isLoading: isTaskCalendarFeedLoading,
    error: taskCalendarFeedError,
  } = useTaskCalendarFeed();
  const [newIcalUrl, setNewIcalUrl] = useState('');
  const [newIcalColor, setNewIcalColor] = useState('#3b82f6');
  const [newIcalName, setNewIcalName] = useState('');
  const createEvent = useCreateCalendarEvent();
  const updateEvent = useUpdateCalendarEvent();
  const deleteEvent = useDeleteCalendarEvent();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  // Get tasks with due dates
  const { data: allTasks = [] } = useTasks();
  // Hide tasks that are already linked to calendar events to avoid duplicate items.
  const tasksWithDates = showTasksInCalendar
    ? allTasks.filter((t) => t.due_date && !t.is_completed && !t.calendar_event_id && !t.calendar_source_key && !(t.description || '').includes('[calendar_source:'))
    : [];

  const [formData, setFormData] = useState<Partial<CreateInput<CalendarEvent>>>({
    title: '',
    type: 'Event',
    start_time: '',
    end_time: '',
    all_day: false,
    color: EVENT_TYPE_COLORS.Event,
    description: '',
    location: '',
    link: '',
    recurrence: 'none',
    recurrence_end: '',
    shift_person: '',
  });
  const [taskForm, setTaskForm] = useState<Partial<CreateInput<Task>>>({
    title: '',
    description: '',
    due_date: '',
    due_time: '',
    duration_minutes: 45,
    priority: 'none',
  });

  const getEventSourceKey = (event: ExtendedCalendarEvent): string => {
    if ('isIcal' in event && event.isIcal) return `ical:${event.id}`;
    const eventId = ('originalId' in event ? event.originalId : undefined) || event.id;
    return `event:${eventId}`;
  };

  const getNormalizedEventBounds = (event: ExtendedCalendarEvent) => {
    const start = parseISO(event.start_time);
    let end = parseISO(event.end_time);
    if (end <= start) {
      // Treat same-day early-morning end times as overnight into next day.
      end = addDays(end, 1);
    }
    return { start, end };
  };

  const getTaskStartDateTime = (task: Task): Date | null => {
    if (!task.due_date) return null;
    const normalizedTime = task.due_time ? task.due_time.slice(0, 5) : '00:00';
    const parsed = parseISO(`${task.due_date}T${normalizedTime}:00`);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
  };

  const ensureCalendarTagId = async (): Promise<string> => {
    const { data: existing, error: findError } = await supabase
      .from('tags')
      .select('id,name')
      .ilike('name', 'calendar')
      .limit(1);
    if (findError) throw findError;
    if (existing && existing.length > 0) return existing[0].id as string;

    const { data: created, error: createError } = await supabase
      .from('tags')
      .insert({ name: 'calendar', color: '#8b5cf6' })
      .select('id')
      .single();
    if (createError) throw createError;
    return created.id as string;
  };

  const getEventTaskLink = async (eventId: string): Promise<string | null> => {
    const { data, error } = await supabase
      .from('calendar_task_links')
      .select('task_id')
      .eq('calendar_event_id', eventId)
      .eq('is_active', true)
      .limit(1);
    if (error) throw error;
    if (!data || data.length === 0) return null;
    return (data[0] as { task_id: string }).task_id;
  };

  const syncEventTaskLink = async (eventRecord: CalendarEvent) => {
    // Use local date/time so "Today" in Tasks matches user timezone (not UTC date slice).
    const localStart = new Date(eventRecord.start_time);
    const eventDate = format(localStart, 'yyyy-MM-dd');
    const eventTime = eventRecord.all_day ? undefined : format(localStart, 'HH:mm');
    const eventDurationMinutes = Math.max(
      15,
      Math.round((new Date(eventRecord.end_time).getTime() - new Date(eventRecord.start_time).getTime()) / 60000)
    );

    if (!enableAsTask) {
      if (linkedTaskId) {
        await supabase
          .from('calendar_task_links')
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .eq('calendar_event_id', eventRecord.id)
          .eq('task_id', linkedTaskId);

        await updateTask.mutateAsync({
          id: linkedTaskId,
          data: { calendar_event_id: null },
        });
      }
      return;
    }

    const calendarTagId = await ensureCalendarTagId();

    if (linkedTaskId) {
      const { data: linkedTask } = await supabase
        .from('tasks')
        .select('tag_ids')
        .eq('id', linkedTaskId)
        .single();
      const existingTagIds = ((linkedTask as { tag_ids?: string[] } | null)?.tag_ids ?? []);
      const mergedTagIds = existingTagIds.includes(calendarTagId)
        ? existingTagIds
        : [...existingTagIds, calendarTagId];
      await updateTask.mutateAsync({
        id: linkedTaskId,
        data: {
          title: eventRecord.title,
          description: eventRecord.description || undefined,
          due_date: eventDate,
          due_time: eventTime,
          duration_minutes: eventRecord.all_day ? undefined : eventDurationMinutes,
          tag_ids: mergedTagIds,
          calendar_event_id: eventRecord.id,
          calendar_source_key: `event:${eventRecord.id}`,
        },
      });
      await supabase
        .from('calendar_task_links')
        .upsert({
          calendar_event_id: eventRecord.id,
          task_id: linkedTaskId,
          sync_mode: 'event_to_task',
          is_active: true,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'calendar_event_id,task_id' });
      return;
    }

    const createdTask = await createTask.mutateAsync({
      title: eventRecord.title,
      description: eventRecord.description || undefined,
      is_completed: false,
      priority: 'none',
      due_date: eventDate,
      due_time: eventTime,
      duration_minutes: eventRecord.all_day ? undefined : eventDurationMinutes,
      reminders_enabled: false,
      tag_ids: [calendarTagId],
      recurrence: 'none',
      recurrence_interval: 1,
      recurrence_end_type: 'never',
      calendar_event_id: eventRecord.id,
      calendar_source_key: `event:${eventRecord.id}`,
    });

    await supabase
      .from('calendar_task_links')
      .insert({
        calendar_event_id: eventRecord.id,
        task_id: createdTask.id,
        sync_mode: 'event_to_task',
        is_active: true,
      });
    setLinkedTaskId(createdTask.id);
  };

  // Merge app events with subscribed iCal events (each subscription has its own color)
  const planItems = usePlanCalendar(calendarStart, calendarEnd);
  const allMergedEvents = useMemo(() => {
    const icalWithColor = icalEvents.map((e) => {
      const title = e.title || '';
      const t = title.toLowerCase();
      const isPrayer = t.includes('fajr') || t.includes('dhuhr') || t.includes('asr') || t.includes('maghrib') || t.includes('isha') || t.includes('dhur');
      
      let color = (e as { color?: string }).color ?? '#3b82f6';
      
      if (e.icalUrl && (e.icalUrl.includes('calendar-feed') || e.icalUrl.includes('tasks'))) {
        // This is the LifeOS feed! Custom colors per category
        const itemType = e.xLifeOsItemType || '';
        const isIcalTask = e.sourceType === 'task' || itemType === 'TASK';
        const isIcalHabit = itemType === 'HABIT';
        
        if (isPrayer) {
          color = '#9ca3af'; // Prayers: gray
        } else if (isIcalTask) {
          color = '#eab308'; // Tasks: yellow
        } else if (isIcalHabit) {
          color = '#a855f7'; // Habits: purple
        } else {
          color = '#3b82f6'; // Events: blue
        }
      } else {
        // External subscription: if it's a prayer, still color it gray
        if (isPrayer) {
          color = '#9ca3af';
        }
      }
      return { ...e, color };
    });
    return [...events, ...icalWithColor, ...planItems].sort(
      (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
    );
  }, [events, icalEvents, planItems]);

  // Generate calendar days
  const calendarDays = useMemo(() => {
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [calendarStart, calendarEnd]);

  // Get events for a specific day
  const getEventsForDay = (day: Date) => {
    return allMergedEvents.filter((event) => {
      const eventDate = parseISO(event.start_time);
      return isSameDay(eventDate, day);
    });
  };

  // Includes events that cross midnight so day view can render overnight spans.
  const getEventsOverlappingDay = (day: Date) => {
    const dayStart = startOfDay(day);
    const dayEndExclusive = addDays(dayStart, 1);
    return allMergedEvents.filter((event) => {
      const { start: eventStart, end: eventEnd } = getNormalizedEventBounds(event);
      return eventStart < dayEndExclusive && eventEnd > dayStart;
    });
  };

  const handleAddIcalUrl = () => {
    const url = newIcalUrl.trim().replace(/^webcal:\/\//i, 'https://');
    if (!url || !url.startsWith('http')) return;
    addIcalUrl(url, newIcalColor, newIcalName);
    setNewIcalUrl('');
    setNewIcalName('');
  };

  const [copiedFeedType, setCopiedFeedType] = useState<string | null>(null);

  const getCategorizedFeedUrl = (type?: string) => {
    if (!taskCalendarFeedUrl) return '';
    return type ? `${taskCalendarFeedUrl}&type=${type}` : taskCalendarFeedUrl;
  };

  const getCategorizedWebcalUrl = (type?: string) => {
    const url = getCategorizedFeedUrl(type);
    return url ? url.replace(/^https?:\/\//i, 'webcal://') : '';
  };

  const handleCopyFeed = async (type?: string) => {
    const url = getCategorizedFeedUrl(type);
    if (!url) return;
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      setCopiedFeedType(type || 'all');
      window.setTimeout(() => setCopiedFeedType(null), 2000);
    } catch {}
  };

  const isTaskCalendarFeedVisible = (type?: string) => {
    const url = getCategorizedFeedUrl(type);
    return !!url && subscriptionList.some((sub) => sub.url === url);
  };

  const handleShowTaskCalendarFeed = (type?: string, name?: string, color?: string) => {
    const url = getCategorizedFeedUrl(type);
    if (!url || isTaskCalendarFeedVisible(type)) return;
    addIcalUrl(url, color || '#a855f7', name || 'LifeOS feed');
  };

  const isLifeOsTaskFeedUrl = (url: string) => {
    try {
      const parsed = new URL(url);
      const currentFeed = taskCalendarFeedUrl ? new URL(taskCalendarFeedUrl) : new URL('/api/calendar/tasks', window.location.origin);
      return parsed.origin === currentFeed.origin && (parsed.pathname === currentFeed.pathname || parsed.pathname === '/api/calendar/tasks');
    } catch {
      return false;
    }
  };

  const buildTaskCalendarFeedUrl = (token: string) => {
    const url = taskCalendarFeedUrl
      ? new URL(taskCalendarFeedUrl)
      : new URL('/api/calendar/tasks', window.location.origin);
    url.searchParams.set('token', token);
    return url.toString();
  };

  const handleResetTaskCalendarFeed = () => {
    resetTaskCalendarFeedToken.mutate(undefined, {
      onSuccess: (feed) => {
        replaceIcalUrls((subscription) => isLifeOsTaskFeedUrl(subscription.url), {
          url: buildTaskCalendarFeedUrl(feed.token),
          color: '#a855f7',
          name: 'LifeOS feed',
        });
      },
    });
  };

  // Get tasks for a specific day
  const getTasksForDay = (day: Date) => {
    return tasksWithDates.filter((task) => {
      if (!task.due_date) return false;
      const taskDate = parseISO(task.due_date);
      return isSameDay(taskDate, day);
    });
  };

  const handleOpenTaskModal = (task: Task) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description || '',
      due_date: task.due_date || '',
      due_time: task.due_time || '',
      duration_minutes: task.duration_minutes ?? 45,
      priority: task.priority || 'none',
    });
    setIsTaskModalOpen(true);
  };

  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    await updateTask.mutateAsync({
      id: editingTask.id,
      data: {
        title: taskForm.title || editingTask.title,
        description: taskForm.description || undefined,
        due_date: taskForm.due_date || undefined,
        due_time: taskForm.due_time || undefined,
        duration_minutes: taskForm.duration_minutes ? Math.max(1, Number(taskForm.duration_minutes)) : undefined,
        priority: (taskForm.priority || 'none') as TaskPriority,
      },
    });

    if (editingTask.calendar_event_id) {
      const datePart = taskForm.due_date || editingTask.due_date;
      const timePart = taskForm.due_time || editingTask.due_time || '09:00';
      const duration = taskForm.duration_minutes ?? editingTask.duration_minutes ?? 45;
      
      if (datePart) {
        const start = new Date(`${datePart}T${timePart.slice(0, 5)}:00`);
        const end = new Date(start.getTime() + duration * 60 * 1000);
        
        try {
          await updateEvent.mutateAsync({
            id: editingTask.calendar_event_id,
            data: {
              title: taskForm.title || editingTask.title,
              description: taskForm.description || undefined,
              start_time: start.toISOString(),
              end_time: end.toISOString(),
            }
          });
        } catch (err) {
          console.error('Failed to sync changes to calendar event:', err);
        }
      }
    }

    setIsTaskModalOpen(false);
    setEditingTask(null);
  };

  const getTaskByEvent = (event: ExtendedCalendarEvent): Task | undefined => {
    const sourceKey = getEventSourceKey(event);
    const eventId = ('originalId' in event ? event.originalId : undefined) || event.id;
    const localStart = new Date(event.start_time);
    const eventDate = format(localStart, 'yyyy-MM-dd');

    return allTasks.find((task) => {
      if (!('isIcal' in event && event.isIcal) && task.calendar_event_id) {
        if (task.calendar_event_id === eventId) {
          const isRecurring = 'isRecurringInstance' in event && event.isRecurringInstance;
          if (isRecurring) {
            return task.due_date === eventDate;
          }
          return true;
        }
      }
      return task.calendar_source_key === sourceKey || (task.description || '').includes(`[calendar_source:${sourceKey}]`);
    });
  };

  const addEventToTasks = async (event: ExtendedCalendarEvent) => {
    const existing = getTaskByEvent(event);
    if (existing) {
      handleOpenTaskModal(existing);
      return;
    }
    const calendarTagId = await ensureCalendarTagId();
    const localStart = new Date(event.start_time);
    const eventDate = format(localStart, 'yyyy-MM-dd');
    const eventTime = event.all_day ? undefined : format(localStart, 'HH:mm');
    const eventDurationMinutes = Math.max(
      15,
      Math.round((new Date(event.end_time).getTime() - new Date(event.start_time).getTime()) / 60000)
    );
    const sourceKey = getEventSourceKey(event);
    const eventId = ('originalId' in event ? event.originalId : undefined) || event.id;

    const createdTask = await createTask.mutateAsync({
      title: event.title,
      description: event.description || undefined,
      is_completed: false,
      priority: 'none',
      due_date: eventDate,
      due_time: eventTime,
      duration_minutes: event.all_day ? undefined : eventDurationMinutes,
      reminders_enabled: false,
      tag_ids: [calendarTagId],
      recurrence: 'none',
      recurrence_interval: 1,
      recurrence_end_type: 'never',
      calendar_event_id: ('isIcal' in event && event.isIcal) ? null : eventId,
      calendar_source_key: sourceKey,
    });
    handleOpenTaskModal(createdTask);
  };

  const removeEventFromTasks = async (event: ExtendedCalendarEvent) => {
    const linkedTask = getTaskByEvent(event);
    if (!linkedTask) return;
    await deleteTask.mutateAsync(linkedTask.id);
  };

  // Navigation
  const goToPrevious = () => {
    if (view === 'day') {
      setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
      return;
    }
    setCurrentDate(view === 'week' ? subWeeks(currentDate, 1) : subMonths(currentDate, 1));
  };

  const goToNext = () => {
    if (view === 'day') {
      setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
      return;
    }
    setCurrentDate(view === 'week' ? addWeeks(currentDate, 1) : addMonths(currentDate, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  // Modal handlers
  const handleOpenModal = useCallback(async (event?: ExtendedCalendarEvent, date?: Date) => {
    if (event) {
      if ('isPlan' in event) {
        navigate('/health');
        return;
      }
      if ('isIcal' in event && event.isIcal) return;
      const calEvent = event as CalendarEvent & { isRecurringInstance?: boolean; originalId?: string };
      setEditingEvent(calEvent);

      // ponytail: parse custom weekly recurrence days
      if (calEvent.recurrence?.startsWith('weekly:')) {
        const days = calEvent.recurrence.split(':')[1].split(',').map(Number);
        setSelectedRecurrenceDays(days);
      } else if (calEvent.recurrence === 'weekly') {
        setSelectedRecurrenceDays([new Date(calEvent.start_time).getDay()]);
      } else {
        setSelectedRecurrenceDays([]);
      }

      setFormData({
        title: calEvent.title,
        type: calEvent.type,
        start_time: format(new Date(calEvent.start_time), "yyyy-MM-dd'T'HH:mm"),
        end_time: format(new Date(calEvent.end_time), "yyyy-MM-dd'T'HH:mm"),
        all_day: calEvent.all_day,
        color: calEvent.color,
        description: calEvent.description,
        location: calEvent.location,
        link: calEvent.link || '',
        recurrence: calEvent.recurrence,
        recurrence_end: calEvent.recurrence_end?.split('T')[0] || '',
        shift_person: calEvent.shift_person,
      });
      try {
        const sourceEventId = calEvent.originalId || calEvent.id;
        const existingTaskId = await getEventTaskLink(sourceEventId);
        setLinkedTaskId(existingTaskId);
        setEnableAsTask(!!existingTaskId);
      } catch {
        setLinkedTaskId(null);
        setEnableAsTask(false);
      }
    } else {
      setEditingEvent(null);
      setLinkedTaskId(null);
      setEnableAsTask(false);
      const defaultDate = date || new Date();
      const startTime = new Date(defaultDate);
      startTime.setHours(9, 0, 0, 0);
      const endTime = new Date(defaultDate);
      endTime.setHours(10, 0, 0, 0);

      setSelectedRecurrenceDays([startTime.getDay()]);

      setFormData({
        title: '',
        type: 'Event',
        start_time: format(startTime, "yyyy-MM-dd'T'HH:mm"),
        end_time: format(endTime, "yyyy-MM-dd'T'HH:mm"),
        all_day: false,
        color: EVENT_TYPE_COLORS.Event,
        description: '',
        location: '',
        link: '',
        recurrence: 'none',
        recurrence_end: '',
        shift_person: '',
      });
    }
    setIsModalOpen(true);
  }, [navigate]);

  useEffect(() => {
    const state = location.state as { triggerAdd?: boolean; date?: string } | null;
    if (state?.triggerAdd) {
      navigate(location.pathname, { replace: true, state: {} });
      const targetDate = state.date ? new Date(state.date) : new Date();
      void handleOpenModal(undefined, targetDate);
    }
  }, [location.state, navigate, location.pathname, handleOpenModal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let recurrenceValue = formData.recurrence;
    if (recurrenceValue === 'weekly') {
      if (selectedRecurrenceDays.length > 0) {
        recurrenceValue = `weekly:${selectedRecurrenceDays.join(',')}`;
      } else {
        const start = new Date(formData.start_time || new Date());
        const startDay = Number.isNaN(start.getTime()) ? new Date().getDay() : start.getDay();
        recurrenceValue = `weekly:${startDay}`;
      }
    }

    const eventData: any = {
      ...formData,
      recurrence: recurrenceValue,
      color: EVENT_TYPE_COLORS[formData.type as EventType],
    };
    if (eventData.recurrence_end === '') {
      eventData.recurrence_end = null;
    }
    if (!eventData.link) delete eventData.link;
    delete eventData.is_completed;
    delete eventData.completed_at;
    if (eventData.start_time && eventData.end_time) {
      const start = new Date(eventData.start_time);
      const end = new Date(eventData.end_time);
      if (!eventData.all_day && end <= start) {
        end.setDate(end.getDate() + 1);
      }
      eventData.start_time = start.toISOString();
      eventData.end_time = end.toISOString();
    }

    try {
      let savedEvent: CalendarEvent;
      if (editingEvent) {
        const eventId = ('originalId' in editingEvent && editingEvent.originalId) || editingEvent.id;
        savedEvent = await updateEvent.mutateAsync({
          id: eventId,
          data: eventData,
        });
      } else {
        savedEvent = await createEvent.mutateAsync(eventData);
      }
      await syncEventTaskLink(savedEvent);
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setIsModalOpen(false);
      setEditingEvent(null);
    } catch {
    }
  };

  const handleDelete = (event: ExtendedCalendarEvent) => {
    if ('isIcal' in event && event.isIcal) return;
    setDeleteEventTarget(event);
  };

  // Selected day events
  const activeDay = selectedDate || currentDate;
  const selectedDayEvents = activeDay ? getEventsOverlappingDay(activeDay) : [];
  const selectedDayTasks = activeDay ? getTasksForDay(activeDay) : [];
  const dayAllDayEvents = selectedDayEvents.filter((e) => e.all_day);
  const activeDayStart = startOfDay(activeDay);
  const activeDayEndExclusive = addDays(activeDayStart, 1);
  const dayTimedItems = [
    ...selectedDayEvents.filter((e) => !e.all_day).map((e) => ({
      id: `event-${e.id}`,
      type: ('sourceType' in e && e.sourceType === 'task') ? 'task-feed' as const : 'event' as const,
      title: e.title,
      start: getNormalizedEventBounds(e).start,
      end: getNormalizedEventBounds(e).end,
      color: e.color ?? ('type' in e && e.type ? EVENT_TYPE_COLORS[e.type as EventType] : '#64748b'),
      isIcal: 'isIcal' in e && e.isIcal,
      event: e as ExtendedCalendarEvent,
    })),
    ...selectedDayTasks
      .filter((t) => !!t.due_time)
      .map((t) => {
        const start = getTaskStartDateTime(t);
        if (!start) return null;
        const end = new Date(start.getTime() + Math.max(1, Number(t.duration_minutes || 45)) * 60000);
        return {
          id: `task-${t.id}`,
          type: 'task' as const,
          title: t.title,
          start,
          end,
          color: '#eab308',
          isIcal: false,
          task: t,
        };
      }),
  ].filter((item): item is NonNullable<typeof item> => !!item).sort((a, b) => a.start.getTime() - b.start.getTime());
  const isActiveDayToday = isToday(activeDay);
  const currentMinute = new Date().getHours() * 60 + new Date().getMinutes();

  // Listen for mobile header "+" button clicks
  useEffect(() => {
    const handleHeaderPlus = () => {
      void handleOpenModal();
    };
    window.addEventListener('app-trigger-add-calendar', handleHeaderPlus);
    return () => window.removeEventListener('app-trigger-add-calendar', handleHeaderPlus);
  }, [handleOpenModal]);

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto px-3 sm:px-6 pb-28 sm:pb-12">
      {/* Header - Desktop only */}
      <div className="hidden md:flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
          <p className="text-muted-foreground">Manage events, shifts, and deadlines</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadCalendarIcs(allEvents)}
            title="Export events as .ics to add to Apple Calendar, Google Calendar, etc."
          >
            <CalendarPlus size={18} />
            Add to Calendar
          </Button>
          <AddButton onClick={() => void handleOpenModal()} label="Add event" />
        </div>
      </div>

      {/* Calendar Navigation */}
      <div className="space-y-3">
        {/* View switch + task toggle */}
        <div className="flex items-center gap-2">
          <div className="flex flex-1 sm:flex-none p-0.5 rounded-[10px] bg-secondary gap-0.5">
            {(['month', 'day'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={cn(
                  "flex-1 sm:flex-none sm:px-6 min-h-[36px] rounded-[8px] text-[13px] font-semibold transition-colors whitespace-nowrap select-none",
                  view === v
                    ? "bg-card dark:bg-white/20 text-foreground"
                    : "text-muted-foreground"
                )}
              >
                {v === 'month' ? 'Month' : 'Day'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={goToToday}
            className="inline-flex items-center px-3.5 min-h-[36px] rounded-full text-[13px] font-semibold bg-secondary text-primary select-none"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setShowTasksInCalendar(!showTasksInCalendar)}
            aria-pressed={showTasksInCalendar}
            title="Toggle task chips on calendar"
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-full text-[13px] font-semibold transition-colors select-none",
              showTasksInCalendar ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground"
            )}
          >
            {showTasksInCalendar && <Check size={14} />}
            Tasks
          </button>
          <HijriControls
            className="inline-flex items-center px-3.5 min-h-[36px] rounded-full text-[13px] font-semibold select-none"
            onClassName="bg-primary/15 text-primary"
            offClassName="bg-secondary text-muted-foreground"
          />
        </div>

        {/* Date row */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={goToPrevious}
            aria-label="Previous"
            className="size-11 -ms-2 flex items-center justify-center rounded-full text-primary active:opacity-60"
          >
            <ChevronLeft size={22} />
          </button>
          <h2 className="text-[17px] font-semibold text-center select-none">
            {view === 'day'
              ? format(currentDate, 'EEE, MMM d, yyyy')
              : view === 'week'
              ? `${format(calendarStart, 'MMM d')} - ${format(calendarEnd, 'MMM d, yyyy')}`
              : format(currentDate, 'MMMM yyyy')}
            {showHijri && (
              <span className="block text-xs font-normal text-muted-foreground" data-testid="hijri-title">
                <bdi>
                  {view === 'day'
                    ? hijriDay(currentDate, hijriOffset, language)
                    : view === 'week'
                    ? hijriRange(calendarStart, calendarEnd, hijriOffset, language)
                    : hijriRange(monthStart, monthEnd, hijriOffset, language)}
                </bdi>
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={goToNext}
            aria-label="Next"
            className="size-11 -me-2 flex items-center justify-center rounded-full text-primary active:opacity-60"
          >
            <ChevronRight size={22} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Calendar Grid */}
        <div className="lg:col-span-3">
          {view === 'day' ? (
            <div className="liquid-glass-card p-4">
              {dayAllDayEvents.length > 0 && (
                <div className="mb-4 rounded-xl border border-border bg-black/10 dark:bg-foreground/5 p-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase mb-2">All Day</p>
                  <div className="space-y-1.5">
                    {dayAllDayEvents.map((event) => {
                      const color = event.color ?? ('type' in event && event.type ? EVENT_TYPE_COLORS[event.type as EventType] : '#64748b');
                      const isIcal = 'isIcal' in event && event.isIcal;
                      const isIcalTask = isIcal && 'sourceType' in event && event.sourceType === 'task';
                      return (
                        <div key={`all-${event.id}`} className="flex items-center gap-2 rounded px-2 py-1" style={{ backgroundColor: `${color}25` }}>
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                          {isIcalTask ? (
                            <CheckSquare size={12} className="text-yellow-500 flex-shrink-0" />
                          ) : isIcal ? (
                            <Link2 size={12} className="text-muted-foreground flex-shrink-0" />
                          ) : null}
                          <span dir="auto" className="text-sm truncate">{event.title}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="relative h-[72vh] overflow-y-auto rounded-xl border border-border bg-black/5 dark:bg-foreground/2">
                <div className="relative min-h-[1440px]">
                  {Array.from({ length: 24 }).map((_, hour) => (
                    <div key={hour} className="absolute start-0 end-0 border-t border-border" style={{ top: `${hour * 60}px` }}>
                      <span className="absolute -top-2 start-2 bg-transparent text-[11px] text-muted-foreground px-1">
                        {format(new Date(2026, 0, 1, hour, 0), 'h a')}
                      </span>
                    </div>
                  ))}
                  {isActiveDayToday && (
                    <div
                      className="absolute start-14 end-2 z-20 border-t border-red-500"
                      style={{ top: `${currentMinute}px` }}
                    >
                      <span className="absolute -top-2 -start-12 text-[10px] text-red-500">Now</span>
                    </div>
                  )}
                  {dayTimedItems.map((item) => {
                    const renderStart = item.start < activeDayStart ? activeDayStart : item.start;
                    const renderEnd = item.end > activeDayEndExclusive ? activeDayEndExclusive : item.end;
                    const startMin = Math.max(0, Math.floor((renderStart.getTime() - activeDayStart.getTime()) / 60000));
                    const endMin = Math.min(1440, Math.ceil((renderEnd.getTime() - activeDayStart.getTime()) / 60000));
                    if (endMin <= startMin) return null;
                    const top = Math.max(0, startMin);
                    const height = Math.max(28, endMin - startMin);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (item.type === 'task' && item.task) handleOpenTaskModal(item.task);
                          if (item.type === 'event' && item.event && (!item.isIcal || 'isPlan' in item.event)) void handleOpenModal(item.event);
                        }}
                        className="absolute start-14 end-2 rounded-md border px-2 py-1 text-start text-xs"
                        style={{ top: `${top}px`, height: `${height}px`, borderColor: `${item.color}80`, backgroundColor: `${item.color}22`, color: item.color }}
                      >
                        <div className="flex items-center gap-1">
                          {item.type === 'task' || item.type === 'task-feed' ? (
                            <CheckSquare size={11} className="text-yellow-500" />
                          ) : (
                            <Circle size={10} />
                          )}
                          <span className="font-medium truncate">{item.title}</span>
                        </div>
                        <div className="text-[10px] opacity-80 mt-0.5">
                          {format(renderStart, 'h:mm a')} - {format(renderEnd, 'h:mm a')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
          <div className="liquid-glass-card overflow-hidden">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 border-b border-border">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-2 text-center text-[11px] font-semibold text-muted-foreground">
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Days */}
            <div className="grid grid-cols-7">
              {calendarDays.map((day, index) => {
                const dayEvents = getEventsForDay(day);
                const dayTasks = getTasksForDay(day);
                const isCurrentMonth = isSameMonth(day, currentDate);
                const isSelected = selectedDate && isSameDay(day, selectedDate);
                const totalItems = dayEvents.length + dayTasks.length;
                const dotColors = [
                  ...dayEvents.map((e) => e.color ?? ('type' in e && e.type ? EVENT_TYPE_COLORS[e.type as EventType] : '#64748b')),
                  ...dayTasks.map(() => '#eab308'),
                ].slice(0, 3);

                return (
                  <div
                    key={index}
                    onClick={() => setSelectedDate(day)}
                    className={cn(
                      "p-1 sm:border-b sm:border-e sm:border-border cursor-pointer transition-colors active:bg-secondary",
                      view === 'week' ? "min-h-[200px]" : "min-h-[56px] sm:min-h-[100px]",
                      !isCurrentMonth && "sm:bg-foreground/5",
                      isSelected && "sm:bg-foreground/10"
                    )}
                  >
                    <div className="flex items-center justify-center mb-1">
                      <span className={cn(
                        "size-8 flex items-center justify-center rounded-full text-[17px] sm:text-sm",
                        isSelected && !isToday(day) && "bg-secondary font-semibold",
                        isToday(day) && "bg-primary text-primary-foreground font-semibold",
                        !isCurrentMonth && "text-muted-foreground"
                      )}>
                        {format(day, 'd')}
                      </span>
                    </div>
                    {showHijri && (
                      <div className={cn('-mt-0.5 mb-1 truncate text-center text-[10px] leading-tight text-muted-foreground', !isCurrentMonth && 'opacity-60')}>
                        <bdi>{hijriCell(day, hijriOffset, language)}</bdi>
                      </div>
                    )}
                    <div className="sm:hidden flex justify-center gap-1 h-1.5">
                      {dotColors.map((c, i) => (
                        <span key={i} className="size-1.5 rounded-full" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                    <div className="hidden sm:block space-y-0.5 overflow-hidden">
                      {/* Events */}
                      {dayEvents.slice(0, 2).map((event) => {
                        const color = event.color ?? ('type' in event && event.type ? EVENT_TYPE_COLORS[event.type as EventType] : '#64748b');
                        const isIcal = 'isIcal' in event && event.isIcal;
                        const isIcalTask = isIcal && 'sourceType' in event && event.sourceType === 'task';
                        return (
                          <div dir="auto"
                            key={event.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isIcal || 'isPlan' in event) void handleOpenModal(event as ExtendedCalendarEvent);
                            }}
                            className={cn(
                              "text-[11px] px-1 py-0.5 rounded truncate active:opacity-60",
                              (!isIcal || 'isPlan' in event) && "cursor-pointer"
                            )}
                            style={{ backgroundColor: `${color}30`, color }}
                          >
                            {'type' in event && event.type === 'Shift' && 'Shift · '}
                            {isIcalTask ? <CheckSquare size={8} className="inline me-0.5 text-yellow-500" /> : isIcal && !('isPlan' in event) && <Link2 size={8} className="inline me-0.5 opacity-70" />}
                            {event.title}
                          </div>
                        );
                      })}
                      {/* Tasks */}
                      {dayTasks.slice(0, dayEvents.length >= 2 ? 1 : 2).map((task) => (
                        <div dir="auto"
                          key={task.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenTaskModal(task);
                          }}
                          className="text-[11px] px-1 py-0.5 rounded truncate flex items-center gap-0.5 bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 cursor-pointer active:opacity-60"
                        >
                          <CheckSquare size={8} className="text-yellow-500/80" />
                          {task.title}
                        </div>
                      ))}
                      {totalItems > 3 && (
                        <div className="text-[11px] text-muted-foreground text-center">
                          +{totalItems - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          )}
        </div>

        {/* Sidebar - Selected Day Events */}
        <div className="lg:col-span-1">
          <div className="liquid-glass-card p-4 sticky top-4">
            <h3 className="font-semibold mb-4">
              {format(activeDay, 'EEEE, MMM d')}
              {showHijri && (
                <span className="block text-xs font-normal text-muted-foreground">
                  <bdi>{hijriDay(activeDay, hijriOffset, language)}</bdi>
                </span>
              )}
            </h3>

            <Button
              variant="ghost"
              size="sm"
              className="w-full mb-2 min-h-[44px] text-primary text-[17px] justify-start"
              onClick={() => void handleOpenModal(undefined, activeDay)}
            >
              <Plus size={14} />
              Add Event
            </Button>

            <div className="divide-y divide-border">
              {selectedDayEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No events scheduled
                </p>
              ) : (
                selectedDayEvents.map((event) => {
                  const color = event.color ?? ('type' in event && event.type ? EVENT_TYPE_COLORS[event.type as EventType] : '#64748b');
                  const isIcal = 'isIcal' in event && event.isIcal;
                  const isIcalTask = isIcal && 'sourceType' in event && event.sourceType === 'task';
                  const linkedTask = getTaskByEvent(event as ExtendedCalendarEvent);
                  return (
                  <div
                    key={event.id}
                    className="py-3 active:bg-secondary/60 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-2 h-2 rounded-full flex-shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          {isIcalTask ? <CheckSquare size={12} className="text-yellow-500 flex-shrink-0" /> : isIcal && !('isPlan' in event) && <Link2 size={12} className="text-muted-foreground flex-shrink-0" />}
                          <span dir="auto" className="font-medium text-sm truncate">{event.title}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                          <Clock size={12} />
                          {event.all_day ? (
                            'All day'
                          ) : (
                            `${format(getNormalizedEventBounds(event as ExtendedCalendarEvent).start, 'h:mm a')} - ${format(getNormalizedEventBounds(event as ExtendedCalendarEvent).end, 'h:mm a')}`
                          )}
                        </div>
                        {event.location && (
                          <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                            <MapPin size={12} />
                            {event.location}
                          </div>
                        )}
                        {'isRecurringInstance' in event && event.isRecurringInstance && (
                          <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                            <Repeat size={12} />
                            Recurring
                          </div>
                        )}
                        {event.description && (
                          <p className="mt-2 text-xs text-muted-foreground whitespace-pre-line break-words">
                            {event.description}
                          </p>
                        )}
                        {'link' in event && event.link && (
                          <div className="flex items-center gap-1 mt-1.5">
                            <Link2 size={11} className="text-primary shrink-0" />
                            <a
                              href={event.link as string}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-primary hover:underline truncate"
                            >
                              {(event.link as string).replace(/^https?:\/\//, '')}
                            </a>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                                              {'isPlan' in event && (
                                                <Button size="sm" variant="ghost" onClick={() => navigate('/health')}>Open in Health</Button>
                                              )}
                                              {!isIcal && (
                        <>
                          <button
                            onClick={() => void handleOpenModal(event as ExtendedCalendarEvent)}
                            aria-label="Edit event"
                            className="size-10 flex items-center justify-center rounded-full active:bg-secondary transition-colors text-muted-foreground"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(event as ExtendedCalendarEvent)}
                            aria-label="Delete event"
                            className="size-10 -me-2 flex items-center justify-center rounded-full active:bg-destructive/10 text-destructive transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        </>
                      )}
                        </div>
                    </div>
                    {!linkedTask?.is_completed && !('isPlan' in event) && (
                      <label
                        className="mt-2 flex items-center justify-between min-h-[44px] text-[15px] cursor-pointer select-none"
                        title={linkedTask ? 'Remove from Tasks' : 'Add to Tasks'}
                      >
                        <span>Show in Tasks</span>
                        <input
                          type="checkbox"
                          checked={!!linkedTask}
                          onChange={(e) => {
                            if (e.target.checked) {
                              void addEventToTasks(event as ExtendedCalendarEvent);
                              return;
                            }
                            void removeEventFromTasks(event as ExtendedCalendarEvent);
                          }}
                        />
                      </label>
                    )}
                  </div>
                  );
                })
              )}
            </div>
            {selectedDayTasks.length > 0 && (
              <div className="mt-4 divide-y divide-border">
                <h4 className="text-[13px] font-semibold text-muted-foreground pb-2">Tasks</h4>
                {selectedDayTasks.map((task) => (
                  <div
                    key={task.id}
                    className="py-3 active:bg-secondary/60 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5">
                          <CheckSquare size={12} className="text-yellow-500 flex-shrink-0" />
                          <p dir="auto" className="text-sm font-medium truncate">{task.title}</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1.5 ms-7">
                          {task.due_time
                            ? (() => {
                                const start = getTaskStartDateTime(task);
                                return start ? format(start, 'h:mm a') : 'All day';
                              })()
                            : 'All day'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenTaskModal(task)}
                        className="size-10 -me-2 flex items-center justify-center rounded-full active:bg-secondary transition-colors text-muted-foreground"
                        title="Edit task" aria-label="Edit task"
                      >
                        <Edit2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* LifeOS Calendar Feed */}
            <div className="mt-6 pt-4 border-t border-border">
              <h4 className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1 uppercase tracking-wider">
                <CalendarPlus size={12} />
                LifeOS Calendar Feed
              </h4>
              <p className="text-[11px] text-muted-foreground mb-3 leading-relaxed">
                Subscribe from Apple Calendar (iOS/macOS), Google Calendar, or Outlook. This feed dynamically includes your tasks (with due dates), active habits, and calendar events. Edits you make in LifeOS sync automatically.
              </p>
              {taskCalendarFeedError ? (
                <p className="text-xs text-destructive">
                  Calendar feed link unavailable.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="feed-include-completed"
                      className="rounded border-border bg-black/20 text-primary focus:ring-primary h-3.5 w-3.5"
                      checked={taskCalendarFeed?.include_completed ?? false}
                      disabled={updateTaskCalendarFeed.isPending || isTaskCalendarFeedLoading}
                      onChange={(e) => {
                        updateTaskCalendarFeed.mutate({ include_completed: e.target.checked });
                      }}
                    />
                    <label htmlFor="feed-include-completed" className="text-xs text-muted-foreground cursor-pointer select-none">
                      Include completed items
                    </label>
                  </div>

                  <div className="space-y-3">
                    {[
                      { type: undefined, name: 'All-in-One Feed', color: '#a855f7', label: 'Everything', desc: 'Combined tasks, habits, prayers, and events' },
                      { type: 'prayers', name: 'Prayers Feed', color: '#9ca3af', label: 'Prayers', desc: 'Prayer timings' },
                      { type: 'tasks', name: 'Tasks Feed', color: '#eab308', label: 'Tasks', desc: 'Your due tasks' },
                      { type: 'habits', name: 'Habits Feed', color: '#a855f7', label: '⏳ Habits', desc: 'Active habits (excluding prayers & detox)' },
                      { type: 'events', name: 'Events Feed', color: '#3b82f6', label: 'Events', desc: 'Calendar events' },
                    ].map((cfg) => {
                      const feedUrl = getCategorizedFeedUrl(cfg.type);
                      const webcalUrl = getCategorizedWebcalUrl(cfg.type);
                      const isVisible = isTaskCalendarFeedVisible(cfg.type);
                      const isCopied = copiedFeedType === (cfg.type || 'all');

                      return (
                        <div key={cfg.type || 'all'} className="p-3.5 rounded-xl border border-border bg-black/10 dark:bg-foreground/5 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cfg.color }} />
                              <span className="text-xs font-semibold">{cfg.label}</span>
                            </div>
                            <span className="text-[10px] text-muted-foreground">{cfg.desc}</span>
                          </div>
                          
                          <input
                            type="text"
                            value={isTaskCalendarFeedLoading ? 'Preparing link...' : feedUrl}
                            readOnly
                            className="w-full rounded-lg border border-border bg-black/20 dark:bg-foreground/5 px-2.5 py-1.5 text-[10px] text-muted-foreground select-all focus:outline-none"
                          />

                          <div className="flex items-center gap-1.5 pt-1">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              className="min-h-[30px] h-7 px-2 text-[10px] md:min-h-0 border-border"
                              onClick={() => void handleCopyFeed(cfg.type)}
                              disabled={!feedUrl}
                            >
                              <Copy size={10} className="me-1" />
                              {isCopied ? 'Copied' : 'Copy'}
                            </Button>
                            {feedUrl && (
                              <a
                                href={webcalUrl}
                                className="inline-flex items-center justify-center gap-1 font-medium rounded border border-border bg-transparent hover:bg-foreground/5 h-7 px-2 text-[10px] min-h-[30px] md:min-h-0"
                                title="Subscribe directly in Apple Calendar / iOS Calendar"
                              >
                                <CalendarPlus size={10} className="me-1" />
                                Subscribe
                                </a>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-[30px] h-7 px-2 text-[10px] md:min-h-0 border-border"
                                onClick={() => handleShowTaskCalendarFeed(cfg.type, cfg.name, cfg.color)}
                                disabled={!feedUrl || isVisible}
                              >
                                <Link2 size={10} className="me-1" />
                                {isVisible ? 'Shown here' : 'Show here'}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-between items-center pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-[30px] h-7 px-2 text-[10px] md:min-h-0 text-muted-foreground hover:text-foreground"
                        onClick={handleResetTaskCalendarFeed}
                        disabled={resetTaskCalendarFeedToken.isPending || !taskCalendarFeedUrl}
                        title="Create a new subscription link and disable the old one"
                      >
                        <RefreshCw size={12} className="me-1" />
                        Reset All Feeds
                      </Button>
                      <span className="text-[10px] text-muted-foreground italic">
                        Tip: Add 4 feeds to iOS to set custom colors
                      </span>
                    </div>
                  </div>
              )}
            </div>

            {/* Subscribed iCal calendars */}
            <div className="mt-6 pt-4 border-t border-border">
              <h4 className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1 uppercase tracking-wider">
                <Link2 size={12} />
                iCal link
              </h4>
              <p className="text-[11px] text-muted-foreground mb-3 leading-relaxed">
                Add a calendar URL to show its events here (e.g. Google Calendar, Apple Calendar).
              </p>
              <div className="space-y-2 mb-3">
                <input
                  type="text"
                  value={newIcalName}
                  onChange={(e) => setNewIcalName(e.target.value)}
                  placeholder="Calendar name (optional)"
                  className="w-full rounded-lg border border-border bg-black/25 dark:bg-foreground/5 px-2.5 py-1.5 text-xs text-foreground focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newIcalUrl}
                    onChange={(e) => setNewIcalUrl(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddIcalUrl()}
                    placeholder="https:// or webcal://..."
                    className="flex-1 min-w-0 rounded-lg border border-border bg-black/25 dark:bg-foreground/5 px-2.5 py-1.5 text-xs text-foreground focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newIcalColor}
                      onChange={(e) => setNewIcalColor(e.target.value)}
                      className="w-8 h-8 rounded-lg border border-border cursor-pointer bg-transparent"
                      title="Color for this calendar"
                    />
                    <Button variant="secondary" size="sm" onClick={handleAddIcalUrl} disabled={!newIcalUrl.trim()} className="border-border">
                      Add
                    </Button>
                  </div>
                </div>
              </div>
              {subscriptionList.length > 0 && (
                <ul className="space-y-2">
                  {subscriptionList.map((sub) => (
                    <li key={sub.url} className="flex items-center gap-2 text-xs">
                      <input
                        type="color"
                        value={sub.color}
                        onChange={(e) => setIcalColor(sub.url, e.target.value)}
                        className="w-5 h-5 rounded-md border border-border cursor-pointer bg-transparent shrink-0"
                        title="Change color"
                      />
                      <input
                        type="text"
                        value={sub.name}
                        onChange={(e) => setIcalName(sub.url, e.target.value)}
                        className="w-28 sm:w-36 rounded-lg border border-border bg-black/20 dark:bg-foreground/5 px-2 py-1 text-xs text-foreground focus:outline-none"
                        title="Calendar name"
                      />
                      <span className="flex-1 truncate text-muted-foreground text-[10px] ps-1" title={sub.url}>
                        {sub.url.replace(/^https?:\/\//, '').slice(0, 20)}
                        {(sub.url.replace(/^https?:\/\//, '').length > 20) ? '...' : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeIcalUrl(sub.url)}
                        className="p-1 rounded hover:bg-destructive/20 text-destructive shrink-0"
                        aria-label="Remove"
                      >
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Legend */}
            <div className="mt-6 pt-4 border-t border-border">
              <h4 className="text-xs font-medium text-muted-foreground mb-2">Legend</h4>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded" style={{ backgroundColor: '#3b82f6' }} />
                  <span className="text-xs">Event</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded" style={{ backgroundColor: '#f97316' }} />
                  <span className="text-xs">Shift</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded" style={{ backgroundColor: '#ef4444' }} />
                  <span className="text-xs">Deadline</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded" style={{ backgroundColor: '#a855f7' }} />
                  <span className="text-xs">Habit / Reminder</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded" style={{ backgroundColor: '#eab308' }} />
                  <span className="text-xs">Task</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded" style={{ backgroundColor: '#9ca3af' }} />
                  <span className="text-xs">Prayer</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Event Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingEvent ? 'Edit Event' : 'New Event'}
        className="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="Event title"
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Type"
              value={formData.type}
              onChange={(e) => setFormData({
                ...formData,
                type: e.target.value as EventType,
                color: EVENT_TYPE_COLORS[e.target.value as EventType]
              })}
              options={[
                { value: 'Event', label: 'Event' },
                { value: 'Shift', label: 'Shift' },
                { value: 'Deadline', label: 'Deadline' },
                { value: 'Reminder', label: 'Reminder' },
              ]}
            />
            {formData.type === 'Shift' && (
              <Input
                label="Person"
                value={formData.shift_person || ''}
                onChange={(e) => setFormData({ ...formData, shift_person: e.target.value })}
                placeholder="e.g., Ghassan"
              />
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="all_day"
              checked={formData.all_day}
              onChange={(e) => setFormData({ ...formData, all_day: e.target.checked })}
              className="rounded border-border"
            />
            <label htmlFor="all_day" className="text-sm">All day event</label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start"
              type={formData.all_day ? 'date' : 'datetime-local'}
              value={formData.all_day ? formData.start_time?.split('T')[0] : formData.start_time}
              onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
              required
            />
            <Input
              label="End"
              type={formData.all_day ? 'date' : 'datetime-local'}
              value={formData.all_day ? formData.end_time?.split('T')[0] : formData.end_time}
              onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Recurrence"
              value={formData.recurrence?.startsWith('weekly') ? 'weekly' : formData.recurrence}
              onChange={(e) => {
                const val = e.target.value;
                setFormData({ ...formData, recurrence: val });
                if (val === 'weekly') {
                  const start = new Date(formData.start_time || new Date());
                  const startDay = Number.isNaN(start.getTime()) ? new Date().getDay() : start.getDay();
                  setSelectedRecurrenceDays([startDay]);
                }
              }}
              options={[
                { value: 'none', label: 'Does not repeat' },
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'monthly', label: 'Monthly' },
              ]}
            />
            {formData.recurrence && formData.recurrence !== 'none' && (
              <Input
                label="Until"
                type="date"
                value={formData.recurrence_end}
                onChange={(e) => setFormData({ ...formData, recurrence_end: e.target.value })}
              />
            )}
            {formData.recurrence?.startsWith('weekly') && (
              <div className="col-span-2">
                <label className="text-sm font-medium text-foreground">Repeat on</label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {[
                    { value: 0, label: 'Sun' },
                    { value: 1, label: 'Mon' },
                    { value: 2, label: 'Tue' },
                    { value: 3, label: 'Wed' },
                    { value: 4, label: 'Thu' },
                    { value: 5, label: 'Fri' },
                    { value: 6, label: 'Sat' },
                  ].map((d) => {
                    const selected = selectedRecurrenceDays.includes(d.value);
                    return (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => {
                          setSelectedRecurrenceDays((prev) =>
                            prev.includes(d.value)
                              ? prev.filter((x) => x !== d.value)
                              : [...prev, d.value].sort((a, b) => a - b)
                          );
                        }}
                        className={cn(
                          "px-2.5 py-1 text-xs rounded-md border font-medium transition-colors",
                          selected
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border hover:bg-secondary text-muted-foreground"
                        )}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Input
            label="Location"
            value={formData.location || ''}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            placeholder="Add location"
          />

          <Input
            label="Link"
            type="url"
            value={formData.link || ''}
            onChange={(e) => setFormData({ ...formData, link: e.target.value })}
            placeholder="Add link (https://...)"
          />

          <TextArea
            label="Description"
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Add description..."
          />

          <div className="rounded-lg border border-border bg-secondary/20 p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={enableAsTask}
                onChange={(e) => setEnableAsTask(e.target.checked)}
                className="rounded border-border"
              />
              Enable as task
            </label>
            <p className="text-xs text-muted-foreground mt-1">
              Linked events appear in Tasks with the <span className="font-medium">calendar</span> tag.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createEvent.isPending || updateEvent.isPending}>
              {editingEvent ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
      <Modal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        title="Edit Task"
      >
        <form onSubmit={(e) => void handleSubmitTask(e)} className="space-y-4">
          <Input
            label="Title"
            value={taskForm.title || ''}
            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            required
          />
          <TextArea
            label="Description"
            value={taskForm.description || ''}
            onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
            placeholder="Task details"
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Date"
              type="date"
              value={taskForm.due_date || ''}
              onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
            />
            <Input
              label="Time"
              type="time"
              value={taskForm.due_time || ''}
              onChange={(e) => setTaskForm({ ...taskForm, due_time: e.target.value })}
            />
          </div>
          <Input
            label="Duration (minutes)"
            type="number"
            min={1}
            value={Number(taskForm.duration_minutes || 45)}
            onChange={(e) => setTaskForm({ ...taskForm, duration_minutes: Math.max(1, Number(e.target.value || 1)) })}
          />
          <Select
            label="Priority"
            value={(taskForm.priority as string) || 'none'}
            onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })}
            options={[
              { value: 'none', label: 'None' },
              { value: 'low', label: 'Low' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High' },
            ]}
          />
          <div className="flex justify-between gap-2 pt-4">
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!editingTask) return;
                setDeleteTaskId(editingTask.id);
              }}
            >
              Delete
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setIsTaskModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateTask.isPending}>Save</Button>
            </div>
          </div>
        </form>
      </Modal>
      <ConfirmSheet
        isOpen={!!deleteEventTarget}
        title="Delete Event"
        message="Delete this event?"
        confirmLabel="Delete"
        onCancel={() => setDeleteEventTarget(null)}
        onConfirm={() => {
          if (!deleteEventTarget) return;
          const eventId = ('originalId' in deleteEventTarget ? deleteEventTarget.originalId : undefined) || deleteEventTarget.id;
          deleteEvent.mutate(eventId);
          setDeleteEventTarget(null);
        }}
        isLoading={deleteEvent.isPending}
      />
      <ConfirmSheet
        isOpen={!!deleteTaskId}
        title="Delete Task"
        message="Delete this task?"
        confirmLabel="Delete"
        onCancel={() => setDeleteTaskId(null)}
        onConfirm={() => {
          if (!deleteTaskId) return;
          deleteTask.mutate(deleteTaskId, {
            onSuccess: () => {
              setDeleteTaskId(null);
              setIsTaskModalOpen(false);
              setEditingTask(null);
            },
          });
        }}
        isLoading={deleteTask.isPending}
      />
    </div>
  );
}
