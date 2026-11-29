/** Pure Notes logic shared by routes/Notes.web.tsx and routes/Notes.android.tsx. */
import { format, parseISO } from 'date-fns';
import type { MediaAttachment, Note } from '../types/schema';

export const ALL_NOTES = 'all';
export const PINNED_NOTES = 'pinned';
export const BRAIN_DUMP_NOTES = 'braindump';
export const NO_FOLDER = 'none';

export function todayInputDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function noteTitle(title: string, body: string, isBrainDump?: boolean, noteDate?: string | null): string {
  if (isBrainDump && noteDate) {
    const parts = noteDate.split('T')[0].split('-');
    if (parts.length === 3) return `${parseInt(parts[2], 10)}/${parseInt(parts[1], 10)}`;
  }
  const trimmedTitle = title.trim();
  if (trimmedTitle) return trimmedTitle;
  const firstLine = body.trim().split(/\r?\n/)[0]?.trim();
  return firstLine ? firstLine.slice(0, 80) : 'Untitled note';
}

export function getNoteEffectiveTimestamp(note: {
  note_date?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}): number {
  if (note.note_date) {
    const time = new Date(note.note_date.split('T')[0] + 'T23:59:59').getTime();
    if (!isNaN(time)) return time;
  }
  return new Date(note.updated_at || note.created_at || 0).getTime();
}

export function cleanMarkdownPreview(text: string | null | undefined): string {
  if (!text) return 'No content...';
  return text
    .replace(/#{1,6}\s+/g, '') // remove headers #, ##, ###
    .replace(/\*\*(.*?)\*\*/g, '$1') // remove bold **text**
    .replace(/\*(.*?)\*/g, '$1') // remove italics *text*
    .replace(/__(.*?)__/g, '$1') // remove underline __text__
    .replace(/`{1,3}(.*?)`{1,3}/g, '$1') // remove code ticks
    .replace(/\[(.*?)\]\(.*?\)/g, '$1') // remove markdown links [text](url)
    .replace(/^>\s+/gm, '') // remove blockquotes
    .replace(/^[-*+]\s+/gm, '• ') // clean list bullets
    .replace(/^\d+\.\s+/gm, '') // clean numbered lists
    .trim();
}

export function formatNoteDate(value: string | null | undefined): string {
  if (!value) return '';
  try {
    return format(parseISO(value), value.includes('T') ? 'MMM d, h:mm a' : 'MMM d, yyyy');
  } catch {
    return '';
  }
}

/** Notes for a smart filter or folder id, narrowed by search; pinned first, then newest. */
export function filterNotes(notes: Note[], filter: string, search: string): Note[] {
  const q = search.trim().toLowerCase();
  return notes
    .filter((note) => {
      if (filter === PINNED_NOTES) {
        if (!note.is_pinned) return false;
      } else if (filter === BRAIN_DUMP_NOTES) {
        if (!note.is_brain_dump) return false;
      } else if (filter === NO_FOLDER) {
        if (note.folder_id) return false;
      } else if (filter !== ALL_NOTES && note.folder_id !== filter) {
        return false;
      }
      if (!q) return true;
      return `${note.title}\n${note.body}`.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      return getNoteEffectiveTimestamp(b) - getNoteEffectiveTimestamp(a);
    });
}

/** Ticks or unticks the markdown checklist item(s) whose text is `text`. */
export function setChecklistItem(body: string, text: string, checked: boolean): string {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return checked
    ? body.replace(new RegExp(`(-\\s*\\[\\s*\\]\\s*)(${escaped})`, 'gi'), '- [x] $2')
    : body.replace(new RegExp(`(-\\s*\\[x\\]\\s*)(${escaped})`, 'gi'), '- [ ] $2');
}

/** The editable fields of a note. */
export interface NoteDraft {
  title: string;
  body: string;
  date: string;
  folderId: string;
  isPinned: boolean;
  isBrainDump: boolean;
  attachments: MediaAttachment[];
}

export function draftFromNote(note: Note): NoteDraft {
  return {
    title: note.title,
    body: note.body,
    date: note.note_date?.split('T')[0] || todayInputDate(),
    folderId: note.folder_id || NO_FOLDER,
    isPinned: !!note.is_pinned,
    isBrainDump: !!note.is_brain_dump,
    attachments: note.attachments || [],
  };
}

/** A blank draft that lands in whatever the list is currently filtered to. */
export function emptyDraft(filter: string = ALL_NOTES): NoteDraft {
  const isSmart = filter === ALL_NOTES || filter === PINNED_NOTES || filter === BRAIN_DUMP_NOTES;
  return {
    title: '',
    body: '',
    date: todayInputDate(),
    folderId: isSmart ? NO_FOLDER : filter,
    isPinned: false,
    isBrainDump: filter === BRAIN_DUMP_NOTES,
    attachments: [],
  };
}

export function hasDraftContent(draft: NoteDraft): boolean {
  return draft.title.trim().length > 0 || draft.body.trim().length > 0 || draft.attachments.length > 0;
}

export function isSameDraft(a: NoteDraft, b: NoteDraft): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The row to write for a draft. */
export function draftPayload(draft: NoteDraft) {
  return {
    title: noteTitle(draft.title, draft.body),
    body: draft.body,
    note_date: draft.date || todayInputDate(),
    folder_id: draft.folderId === NO_FOLDER ? null : draft.folderId,
    is_pinned: draft.isPinned,
    is_brain_dump: draft.isBrainDump,
    attachments: draft.attachments,
  };
}
