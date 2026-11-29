/**
 * Android APK: the full-screen note editor behind /notes?note=<id>. Leaving it (back arrow, system
 * back, switching destination, backgrounding the app) saves the draft, as Android note apps do.
 */
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { marked } from 'marked';
import { clsx } from 'clsx';
import { Eye, Pencil, Pin, Save, Sparkles, Trash2 } from 'lucide-react';
import { useCreateNote, useDeleteNote, useTogglePinNote, useUpdateNote } from '../../hooks/useNotes';
import { useTasks, useToggleTask } from '../../hooks/useTasks';
import { useUIStore } from '../../stores/useUIStore';
import { askAI } from '../../lib/ai';
import {
  NO_FOLDER,
  draftFromNote,
  draftPayload,
  hasDraftContent,
  isSameDraft,
  setChecklistItem,
  type NoteDraft,
} from '../../lib/notes';
import { AINoteOrganizerSheet } from '../AINoteOrganizerSheet';
import { AttachmentManager } from '../AttachmentManager';
import { ConfirmSheet } from '../ui';
import type { CreateInput, Note, NoteFolder } from '../../types/schema';

const ICON_BUTTON =
  'flex size-12 shrink-0 items-center justify-center rounded-m3-full touch-manipulation active:bg-m3-on-surface/10 disabled:opacity-40';
const FIELD =
  'min-h-12 min-w-0 rounded-m3-small border border-m3-outline bg-transparent px-3 text-m3-body-medium text-m3-on-surface';
const TONAL =
  'inline-flex min-h-12 shrink-0 items-center gap-2 rounded-m3-full bg-m3-secondary-container px-4 text-m3-label-large text-m3-on-secondary-container disabled:opacity-40';

interface AndroidNoteEditorProps {
  noteId: string;
  /** The saved row; undefined for a note that hasn't been created yet. */
  note?: Note;
  initialDraft: NoteDraft;
  folders: NoteFolder[];
  /** Leaves the editor (after a delete). */
  onClose: () => void;
}

export function AndroidNoteEditor({ noteId, note, initialDraft, folders, onClose }: AndroidNoteEditorProps) {
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();
  const deleteNote = useDeleteNote();
  const togglePin = useTogglePinNote();
  const { data: tasks = [] } = useTasks();
  const toggleTask = useToggleTask();
  const aiEnabled = useUIStore((s) => s.aiEnabled);

  const [draft, setDraft] = useState(initialDraft);
  /** What the server (or offline queue) has. State for rendering, refs for the leave handlers. */
  const [saved, setSaved] = useState(initialDraft);
  const [exists, setExists] = useState(!!note);
  const draftRef = useRef(draft);
  const savedRef = useRef(saved);
  const existsRef = useRef(exists);
  const deletedRef = useRef(false);

  const [isEditing, setIsEditing] = useState(!note);
  const [message, setMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const [aiBusy, setAiBusy] = useState<'summary' | 'clean' | null>(null);

  const change = (patch: Partial<NoteDraft>) => {
    draftRef.current = { ...draftRef.current, ...patch };
    setDraft(draftRef.current);
    setMessage('');
  };
  const markSaved = (next: NoteDraft) => {
    savedRef.current = next;
    setSaved(next);
  };
  const markExists = (next: boolean) => {
    existsRef.current = next;
    setExists(next);
  };

  /** Writes the draft if it has unsaved content. Resolves false if the write failed. */
  const save = async (): Promise<boolean> => {
    const next = draftRef.current;
    const previous = savedRef.current;
    if (deletedRef.current || !hasDraftContent(next) || isSameDraft(next, previous)) return true;
    const creating = !existsRef.current;
    // Marked before the request, so a second save while it runs can't insert the note twice.
    markSaved(next);
    markExists(true);
    try {
      if (creating) await createNote.mutateAsync({ ...draftPayload(next), id: noteId } as CreateInput<Note>);
      else await updateNote.mutateAsync({ id: noteId, data: draftPayload(next) });
      return true;
    } catch (err) {
      console.error('Saving the note failed:', err);
      markSaved(previous);
      if (creating) markExists(false);
      setMessage('Couldn’t save. Try again.');
      return false;
    }
  };

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void saveRef.current();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      void saveRef.current();
    };
  }, []);

  // The row changed elsewhere (e.g. a linked task ticked its checklist item): adopt it if there are
  // no local edits to lose.
  useEffect(() => {
    if (!note || !isSameDraft(draftRef.current, savedRef.current)) return;
    const fresh = draftFromNote(note);
    draftRef.current = fresh;
    savedRef.current = fresh;
    setDraft(fresh);
    setSaved(fresh);
    setExists(true);
    existsRef.current = true;
  }, [note]);

  const handleSave = async () => {
    if (!hasDraftContent(draftRef.current)) {
      setMessage('Write something first.');
      return;
    }
    if (await save()) setMessage('Saved');
  };

  const handleDelete = async () => {
    deletedRef.current = true;
    try {
      await deleteNote.mutateAsync(noteId);
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      console.error('Deleting the note failed:', err);
      deletedRef.current = false;
      setConfirmDelete(false);
      setMessage('Couldn’t delete. Try again.');
    }
  };

  const handlePin = () => {
    const isPinned = !draftRef.current.isPinned;
    change({ isPinned });
    if (existsRef.current) {
      markSaved({ ...savedRef.current, isPinned });
      togglePin.mutate({ id: noteId, is_pinned: isPinned });
    }
  };

  const runAi = async (kind: 'summary' | 'clean') => {
    const body = draftRef.current.body;
    if (!body.trim()) return;
    setAiBusy(kind);
    try {
      if (kind === 'summary') {
        const result = await askAI(
          'You are an AI assistant that summarizes note contents into concise markdown bullets.',
          `Provide a concise markdown summary of the note below (prefixed with "### TL;DR Summary"):\n\n${body}`,
        );
        change({ body: `${draftRef.current.body.trim()}\n\n${result}` });
      } else {
        const result = await askAI(
          'You are an expert editor. Format raw messy text into structured markdown with clear headings and bullet points.',
          `Clean up and format this note into clean markdown:\n\n${body}`,
        );
        change({ body: result });
      }
    } catch (err) {
      console.error('AI note action failed:', err);
      setMessage('The AI request failed.');
    } finally {
      setAiBusy(null);
    }
  };

  /** Tapping a checklist row in the preview ticks it (and its linked task, if any). */
  const handlePreviewClick = async (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('a')) return;
    const item = target.closest('li');
    const box = item?.querySelector<HTMLInputElement>(':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]');
    const text = item?.textContent?.trim();
    if (!box || !text) return;
    const checked = target === box ? box.checked : !box.checked;
    box.checked = checked;

    const task =
      tasks.find((t) => t.source_note_id === noteId && t.title.trim().toLowerCase() === text.toLowerCase()) ??
      tasks.find((t) => !t.source_note_id && t.title.trim().toLowerCase() === text.toLowerCase());
    const linked = task && task.is_completed !== checked ? task : undefined;

    // A linked task writes the note body itself, from the stored row: store local edits first.
    if (linked && !(await save())) return;
    const body = setChecklistItem(draftRef.current.body, text, checked);
    change({ body });
    if (linked) {
      markSaved({ ...savedRef.current, body });
      toggleTask.mutate(linked.id);
    } else {
      await save();
    }
  };

  const isDirty = !isSameDraft(draft, saved) && hasDraftContent(draft);
  const status = message || (isDirty ? 'Unsaved changes' : exists ? 'Saved' : 'New note');
  const proposed = note?.ai_analysis?.tasks?.length ?? 0;
  const noBody = !draft.body.trim();

  return (
    <div className="flex h-full min-h-0 flex-col text-m3-on-surface">
      <div className="flex shrink-0 items-center gap-1">
        <input
          type="text"
          dir="auto"
          aria-label="Title"
          value={draft.title}
          onChange={(e) => change({ title: e.target.value })}
          placeholder="Title"
          className="min-h-12 min-w-0 flex-1 border-none bg-transparent text-m3-title-large outline-none placeholder:text-m3-on-surface-variant"
        />
        <button
          type="button"
          aria-label="Pin note"
          aria-pressed={draft.isPinned}
          data-haptic="selection"
          onClick={handlePin}
          className={clsx(ICON_BUTTON, draft.isPinned ? 'text-m3-primary' : 'text-m3-on-surface-variant')}
        >
          <Pin size={24} className={clsx(draft.isPinned && 'fill-current')} aria-hidden />
        </button>
        {exists && (
          <button
            type="button"
            aria-label="Delete note"
            onClick={() => setConfirmDelete(true)}
            className={clsx(ICON_BUTTON, 'text-m3-on-surface-variant')}
          >
            <Trash2 size={24} aria-hidden />
          </button>
        )}
        <button
          type="button"
          aria-label={isEditing ? 'Preview' : 'Edit'}
          onClick={() => setIsEditing((v) => !v)}
          className={clsx(ICON_BUTTON, 'text-m3-on-surface-variant')}
        >
          {isEditing ? <Eye size={24} aria-hidden /> : <Pencil size={24} aria-hidden />}
        </button>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2 py-2">
        <select
          aria-label="Folder"
          value={draft.folderId}
          onChange={(e) => change({ folderId: e.target.value })}
          className={clsx(FIELD, 'flex-1')}
        >
          <option value={NO_FOLDER} className="bg-m3-surface-container">No folder</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id} className="bg-m3-surface-container">
              {f.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Note date"
          value={draft.date}
          onChange={(e) => change({ date: e.target.value })}
          className={clsx(FIELD, 'flex-1')}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {isEditing ? (
          <textarea
            dir="auto"
            aria-label="Note text"
            value={draft.body}
            onChange={(e) => change({ body: e.target.value })}
            placeholder="Start typing. Markdown works."
            className="min-h-40 w-full flex-1 resize-none border-none bg-transparent py-2 text-m3-body-large outline-none placeholder:text-m3-on-surface-variant"
          />
        ) : noBody ? (
          <p className="min-h-40 flex-1 py-2 text-m3-body-large text-m3-on-surface-variant">Empty note.</p>
        ) : (
          <div
            dir="auto"
            className="m3-note-preview note-selectable min-h-40 flex-1 select-text py-2 text-m3-body-large"
            onClick={(e) => void handlePreviewClick(e)}
            dangerouslySetInnerHTML={{
              // marked renders task-list boxes disabled; enable them so they can be tapped.
              __html: (marked.parse(draft.body) as string).replace(/<input ([^>]*?)disabled="" /g, '<input $1'),
            }}
          />
        )}
        {(isEditing || draft.attachments.length > 0) && (
          <div className="shrink-0 border-t border-m3-outline-variant py-3">
            <h2 className="pb-2 text-m3-title-small text-m3-on-surface-variant">Attachments</h2>
            <AttachmentManager
              attachments={draft.attachments}
              onChange={(attachments) => change({ attachments })}
              category="notes"
              readOnly={!isEditing}
            />
          </div>
        )}
      </div>

      {aiEnabled && (
        <div className="flex shrink-0 gap-2 overflow-x-auto py-2">
          <button type="button" className={TONAL} disabled={noBody} onClick={() => setOrganizerOpen(true)}>
            <Sparkles size={18} aria-hidden />
            {proposed > 0 ? `Proposed tasks (${proposed})` : 'Extract tasks'}
          </button>
          <button type="button" className={TONAL} disabled={noBody || aiBusy != null} onClick={() => void runAi('summary')}>
            <Sparkles size={18} className={clsx(aiBusy === 'summary' && 'animate-spin')} aria-hidden />
            Summarize
          </button>
          <button type="button" className={TONAL} disabled={noBody || aiBusy != null} onClick={() => void runAi('clean')}>
            <Sparkles size={18} className={clsx(aiBusy === 'clean' && 'animate-spin')} aria-hidden />
            Clean up
          </button>
        </div>
      )}

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-m3-outline-variant pt-2">
        <p role="status" aria-live="polite" className="min-w-0 truncate text-m3-body-small text-m3-on-surface-variant">
          {status}
        </p>
        <button
          type="button"
          disabled={!isDirty}
          onClick={() => void handleSave()}
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-m3-full bg-m3-primary px-6 text-m3-label-large text-m3-on-primary disabled:opacity-40"
        >
          <Save size={18} aria-hidden />
          Save
        </button>
      </div>

      <ConfirmSheet
        isOpen={confirmDelete}
        title="Delete Note"
        message="Are you sure you want to delete this note?"
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
        isLoading={deleteNote.isPending}
      />
      <AINoteOrganizerSheet
        isOpen={organizerOpen}
        onClose={() => setOrganizerOpen(false)}
        noteTitle={draft.title}
        noteBody={draft.body}
        noteId={exists ? noteId : undefined}
        existingAnalysis={note?.ai_analysis}
        onApplyToNote={(content, append) => {
          const body = draftRef.current.body.trim();
          change({ body: append && body ? `${body}\n\n${content}` : content });
          setMessage('AI changes applied to draft');
        }}
      />
    </div>
  );
}
