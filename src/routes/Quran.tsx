import { useEffect } from 'react';
import { QuranMemorizerMain, type SheikhHalqahNote } from '../../lib/quran-memorizer';
import { downloadAndCacheFullQuran } from '../../lib/quran-memorizer/src/services/quranApi';
import { supabase } from '../lib/supabase';
import { isOnline, addToOfflineQueue } from '../lib/offlineSync';
import { useTasks, useToggleTask, useCreateTask } from '../hooks/useTasks';
import { useHabits, useTodayHabitLogs, useLogHabit, useUpdateHabit, useHabitStreaks } from '../hooks/useHabits';
import { useCalendarEvents } from '../hooks/useCalendar';
import { useCreateNote, useNoteFolders, useCreateNoteFolder } from '../hooks/useNotes';
import { useQuranCloudSync } from '../hooks/useQuranCloudSync';

export function QuranRoute() {
  useQuranCloudSync();

  // Silently warm up the Quran IndexedDB cache in background when online
  useEffect(() => {
    if (!isOnline()) return;
    if (typeof window === 'undefined') return;

    try {
      if (window.sessionStorage.getItem('lifeos_quran_prefill_v1')) return;
      window.sessionStorage.setItem('lifeos_quran_prefill_v1', '1');
    } catch {}

    const prefill = async () => {
      try {
        await downloadAndCacheFullQuran();
      } catch (e) {
        console.debug('Background Quran prefill skipped:', e);
      }
    };
    void prefill();
  }, []);
  const { data: tasks = [] } = useTasks();
  const { data: habits = [] } = useHabits();
  const { data: todayLogs = [] } = useTodayHabitLogs();
  const { data: calendarEvents = [] } = useCalendarEvents();
  const habitStreaks = useHabitStreaks(habits.map((h) => h.id));
  const toggleTaskMutation = useToggleTask();
  const createTaskMutation = useCreateTask();
  const logHabitMutation = useLogHabit();
  const updateHabitMutation = useUpdateHabit();
  const createNoteMutation = useCreateNote();
  const { data: noteFolders = [] } = useNoteFolders();
  const createNoteFolderMutation = useCreateNoteFolder();

  const todayStr = new Date().toISOString().split('T')[0];

  const handleToggleTask = (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (task) {
      toggleTaskMutation.mutate(taskId);
    }
  };

  const handleToggleHabit = (habitId: string, isCompleted: boolean, skipQuranAdvance?: boolean) => {
    logHabitMutation.mutate({
      habitId,
      date: todayStr,
      completed: isCompleted,
      skipQuranAdvance,
    });
  };

  const handleUpdateHabitDescription = (habitId: string, description: string) => {
    updateHabitMutation.mutate({
      id: habitId,
      data: { description },
    });
  };

  const handleCreateQuranTask = (title: string, dueDate: string) => {
    createTaskMutation.mutate({
      title,
      due_date: dueDate,
      priority: 'high',
      is_completed: false,
      tag_ids: [],
      recurrence: 'none',
    });
  };

  const handleCreateHalqahNote = async (note: SheikhHalqahNote) => {
    let quranFolder = noteFolders.find(
      (f) => f.name.includes('قرآن') || f.name.includes('تسميع') || f.name.includes('حلقات')
    );
    let folderId = quranFolder?.id;

    if (!folderId) {
      try {
        const createdFolder = await createNoteFolderMutation.mutateAsync({ name: 'حلقات التسميع والقرآن' });
        folderId = createdFolder?.id;
      } catch (e) {
        console.warn('Folder creation warning:', e);
      }
    }

    const ratingLabel =
      note.rating === 'mumtaz'
        ? 'ممتاز'
        : note.rating === 'jayyid_jiddan'
        ? 'جيد جداً'
        : note.rating === 'jayyid'
        ? 'جيد'
        : 'يحتاج تثبيت ومراجعة';

    const noteContent = `
# ملاحظات حلقة التسميع — ${note.surahName} (${note.ayahRange})
- **التاريخ**: ${new Date(note.date).toLocaleDateString('ar-EG-u-nu-latn')}
- **تقييم الجلسة**: ${ratingLabel}
- **السورة والآيات**: ${note.surahName} (${note.ayahRange})

## ملاحظات الأخطاء والمتشابهات:
${note.mistakesNote}
`.trim();

    createNoteMutation.mutate({
      title: `ملاحظات حلقة تسميع - ${note.surahName} (${note.ayahRange})`,
      body: noteContent,
      note_date: todayStr,
      folder_id: folderId,
      tags: ['قرآن', 'تسميع', 'ملاحظات_الشيخ'],
    });
  };

  const handleBookmarkAyah = async (surahName: string, _surahNumber: number, ayahNumber: number, ayahText: string) => {
    let quranFolder = noteFolders.find(
      (f) => f.name.includes('قرآن') || f.name.toLowerCase().includes('quran') || f.name.includes('علامات')
    );
    let folderId = quranFolder?.id;

    if (!folderId) {
      try {
        const createdFolder = await createNoteFolderMutation.mutateAsync({ name: 'علامات القرآن (Quran Bookmarks)', sort_order: 3 });
        folderId = createdFolder?.id;
      } catch (e) {
        console.warn('Folder creation warning:', e);
      }
    }

    const bookmarkSnippet = `### سورة ${surahName} (الآية ${ayahNumber})\n> «${ayahText}»\n*تم الحفظ في: ${new Date().toLocaleDateString('ar-EG-u-nu-latn')} - ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}*`;

    if (!isOnline()) {
      addToOfflineQueue({
        entity: 'notes',
        op: 'create',
        payload: {
          title: 'Quran Bookmarks',
          body: `# علامات وحفظ الآيات (Quran Bookmarks)\n\n${bookmarkSnippet}`,
          note_date: todayStr,
          folder_id: folderId || null,
          tags: ['قرآن', 'علامات', 'quran_bookmarks'],
        },
      });
      return;
    }

    // Check if a note titled 'Quran Bookmarks' already exists
    try {
      const { data: existingNotes } = await supabase
        .from('notes')
        .select('*')
        .ilike('title', '%Quran Bookmarks%')
        .limit(1);

      const targetNote = existingNotes?.[0];
      if (targetNote) {
        const updatedBody = `${targetNote.body.trim()}\n\n---\n${bookmarkSnippet}`;
        await supabase
          .from('notes')
          .update({ body: updatedBody, folder_id: targetNote.folder_id || folderId || null })
          .eq('id', targetNote.id);
      } else {
        createNoteMutation.mutate({
          title: 'Quran Bookmarks',
          body: `# علامات وحفظ الآيات (Quran Bookmarks)\n\n${bookmarkSnippet}`,
          note_date: todayStr,
          folder_id: folderId || null,
          tags: ['قرآن', 'علامات', 'quran_bookmarks'],
        });
      }
    } catch (e) {
      console.warn('Bookmark ayah failed:', e);
    }
  };

  const formattedTasks = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    is_completed: t.is_completed,
    due_date: t.due_date,
  }));

  const formattedHabits = habits.map((h) => {
    const log = todayLogs.find((l) => l.habit_id === h.id);
    return {
      id: h.id,
      title: h.title,
      description: h.description,
      is_completed_today: !!log?.completed,
      streakDays: habitStreaks.data?.[h.id] ?? 0,
    };
  });

  const formattedEvents = calendarEvents.map((e) => ({
    id: e.id,
    title: e.title,
    start_time: e.start_time,
    end_time: e.end_time,
  }));

  return (
    // `contents` adds no box: it only scopes the Android styles (index.android.css).
    <div data-m3-page="quran" className="contents">
      <QuranMemorizerMain
        linkedTasks={formattedTasks}
        linkedHabits={formattedHabits}
        linkedEvents={formattedEvents}
        onToggleTask={handleToggleTask}
        onToggleHabit={handleToggleHabit}
        onUpdateHabitDescription={handleUpdateHabitDescription}
        onCreateQuranTask={handleCreateQuranTask}
        onCreateHalqahNote={handleCreateHalqahNote}
        onBookmarkAyah={handleBookmarkAyah}
        bleedHeader={import.meta.env.MODE !== 'ios'}
      />
    </div>
  );
}

export default QuranRoute;
