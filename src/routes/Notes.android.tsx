/**
 * Android APK Notes (Material 3, list → detail). The list filters with chips; a note opens full
 * screen at /notes?note=<id>, so the app bar and system back return to the list.
 */
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { clsx } from 'clsx';
import { Brain, Check, FileText, FolderCog, ListTodo, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { useDeleteNote, useDeleteNoteFolder, useNoteFolders, useNotes } from '../hooks/useNotes';
import { useBackLayer } from '../lib/backStack';
import {
  ALL_NOTES,
  BRAIN_DUMP_NOTES,
  NO_FOLDER,
  PINNED_NOTES,
  cleanMarkdownPreview,
  draftFromNote,
  emptyDraft,
  filterNotes,
  formatNoteDate,
  noteTitle,
} from '../lib/notes';
import { AndroidNoteEditor } from '../components/notes/AndroidNoteEditor';
import { AndroidFolderSheet } from '../components/notes/AndroidFolderSheet';
import { BrainDumpModal } from '../components/BrainDumpModal';
import { BrainDumpGraphView } from '../components/BrainDumpGraphView';
import { ConfirmSheet, SectionLoader } from '../components/ui';

const ICON_BUTTON =
  'flex size-12 shrink-0 items-center justify-center rounded-m3-full touch-manipulation active:bg-m3-on-surface/10 disabled:opacity-40';
const TONAL =
  'inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-m3-full bg-m3-secondary-container px-4 text-m3-label-large text-m3-on-secondary-container';

export default function Notes() {
  const { data: notes = [], isLoading } = useNotes();
  const { data: folders = [] } = useNoteFolders();
  const deleteNote = useDeleteNote();
  const deleteFolder = useDeleteNoteFolder();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const openId = params.get('note');
  const isNew = params.get('new') === '1';

  const [filter, setFilter] = useState(ALL_NOTES);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [folderToDelete, setFolderToDelete] = useState<string | null>(null);
  const [dumpTab, setDumpTab] = useState<'capture' | 'all' | null>(null);

  useBackLayer(selected != null && !openId, () => setSelected(null));

  const open = (id: string) => setParams({ note: id });
  const close = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else setParams({}, { replace: true });
  };

  const openNote = openId ? notes.find((n) => n.id === openId) : undefined;
  if (openId) {
    if (openNote || isNew) {
      return (
        <AndroidNoteEditor
          key={openId}
          noteId={openId}
          note={openNote}
          initialDraft={openNote ? draftFromNote(openNote) : emptyDraft(filter)}
          folders={folders}
          onClose={close}
        />
      );
    }
    return isLoading ? (
      <SectionLoader label="Loading note..." className="min-h-[160px]" />
    ) : (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <p className="text-m3-body-large text-m3-on-surface-variant">This note isn’t available.</p>
        <button type="button" className={clsx(TONAL, 'flex-none')} onClick={() => setParams({}, { replace: true })}>
          All notes
        </button>
      </div>
    );
  }

  const visible = filterNotes(notes, filter, search);
  const folderName = new Map(folders.map((f) => [f.id, f.name]));
  const chips = [
    { id: ALL_NOTES, label: 'All' },
    { id: PINNED_NOTES, label: 'Pinned' },
    { id: BRAIN_DUMP_NOTES, label: 'Brain dumps' },
    { id: NO_FOLDER, label: 'Uncategorized' },
    ...folders.map((f) => ({ id: f.id, label: f.name })),
  ];
  const isDumpView = filter === BRAIN_DUMP_NOTES;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const bulkDelete = async () => {
    if (!selected) return;
    setBulkBusy(true);
    setError(null);
    try {
      for (const id of selected) await deleteNote.mutateAsync(id);
      setSelected(null);
    } catch {
      setError('Some notes couldn’t be deleted.');
    } finally {
      setBulkBusy(false);
      setConfirmBulk(false);
    }
  };

  const removeFolder = async () => {
    if (!folderToDelete) return;
    setError(null);
    try {
      await deleteFolder.mutateAsync(folderToDelete);
      if (filter === folderToDelete) setFilter(ALL_NOTES);
    } catch {
      setError('Couldn’t delete the folder. Check your connection.');
    } finally {
      setFolderToDelete(null);
    }
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col gap-2 text-m3-on-surface">
      {selected ? (
        <div className="flex min-h-14 shrink-0 items-center gap-1 rounded-m3-full bg-m3-surface-container-high px-1">
          <button type="button" aria-label="Cancel selection" className={ICON_BUTTON} onClick={() => setSelected(null)}>
            <X size={24} aria-hidden />
          </button>
          <p className="min-w-0 flex-1 truncate text-m3-title-medium">{selected.size} selected</p>
          <button
            type="button"
            className="min-h-12 shrink-0 rounded-m3-full px-4 text-m3-label-large text-m3-primary"
            onClick={() => setSelected(new Set(visible.map((n) => n.id)))}
          >
            Select all
          </button>
          <button
            type="button"
            aria-label="Delete selected"
            disabled={selected.size === 0}
            className={clsx(ICON_BUTTON, 'text-m3-error')}
            onClick={() => setConfirmBulk(true)}
          >
            <Trash2 size={24} aria-hidden />
          </button>
        </div>
      ) : (
        <label className="flex min-h-14 shrink-0 items-center gap-3 rounded-m3-full bg-m3-surface-container-high px-4">
          <Search size={24} className="shrink-0 text-m3-on-surface-variant" aria-hidden />
          <input
            type="search"
            aria-label="Search notes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes"
            className="min-h-12 min-w-0 flex-1 border-none bg-transparent text-m3-body-large outline-none placeholder:text-m3-on-surface-variant"
          />
        </label>
      )}

      <div role="group" aria-label="Filter notes" className="flex shrink-0 items-center gap-2 overflow-x-auto">
        {chips.map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={active}
              data-haptic="selection"
              onClick={() => {
                setFilter(chip.id);
                setSelected(null);
              }}
              // 48dp target around the 32dp M3 chip.
              className="flex min-h-12 shrink-0 items-center touch-manipulation"
            >
              <span
                className={clsx(
                  'flex h-8 max-w-48 items-center gap-1 rounded-m3-small border px-3 text-m3-label-large',
                  active
                    ? 'border-transparent bg-m3-secondary-container text-m3-on-secondary-container'
                    : 'border-m3-outline-variant text-m3-on-surface-variant',
                )}
              >
                {active && <Check size={18} className="shrink-0" aria-hidden />}
                <span dir="auto" className="truncate">{chip.label}</span>
              </span>
            </button>
          );
        })}
        <button type="button" aria-label="Manage folders" className={ICON_BUTTON} onClick={() => setFoldersOpen(true)}>
          <FolderCog size={24} aria-hidden />
        </button>
      </div>

      {error && (
        <p role="alert" className="shrink-0 text-m3-body-medium text-m3-error">
          {error}
        </p>
      )}

      {!isDumpView && !selected && visible.length > 0 && (
        <div className="flex shrink-0 items-center justify-between">
          <p className="text-m3-label-medium text-m3-on-surface-variant">
            {visible.length} note{visible.length === 1 ? '' : 's'}
          </p>
          <button
            type="button"
            className="min-h-12 rounded-m3-full px-4 text-m3-label-large text-m3-primary"
            onClick={() => setSelected(new Set())}
          >
            Select
          </button>
        </div>
      )}

      {/* Bottom padding keeps the last card clear of the FAB. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-24">
        {isDumpView ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" className={TONAL} onClick={() => setDumpTab('capture')}>
                <Brain size={18} aria-hidden /> New brain dump
              </button>
              <button type="button" className={TONAL} onClick={() => setDumpTab('all')}>
                <ListTodo size={18} aria-hidden /> All tasks
              </button>
            </div>
            <BrainDumpGraphView onSelectNote={open} />
          </div>
        ) : isLoading ? (
          <SectionLoader label="Loading notes..." className="min-h-[160px]" />
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-m3-on-surface-variant">
            <FileText size={48} aria-hidden />
            <p className="text-m3-body-large">
              {search.trim() ? 'No notes match your search.' : 'No notes here yet. Tap + to write one.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {visible.map((note) => {
              const checked = selected?.has(note.id) ?? false;
              return (
                <li key={note.id}>
                  <button
                    type="button"
                    aria-pressed={selected ? checked : undefined}
                    data-haptic-longpress
                    onClick={() => (selected ? toggle(note.id) : open(note.id))}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      toggle(note.id);
                    }}
                    className={clsx(
                      'block w-full select-none rounded-m3-medium p-4 text-start touch-manipulation',
                      checked
                        ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                        : 'bg-m3-surface-container-low active:bg-m3-surface-container-high',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      {checked && <Check size={18} className="shrink-0" aria-hidden />}
                      {note.is_pinned && <Pin size={16} className="shrink-0 fill-current text-m3-primary" aria-label="Pinned" />}
                      {note.is_brain_dump && <Brain size={16} className="shrink-0 text-m3-tertiary" aria-label="Brain dump" />}
                      <span dir="auto" className="min-w-0 flex-1 truncate text-m3-title-medium">
                        {noteTitle(note.title, note.body, note.is_brain_dump, note.note_date)}
                      </span>
                    </span>
                    <span dir="auto" className="mt-1 line-clamp-2 whitespace-pre-wrap text-m3-body-medium text-m3-on-surface-variant">
                      {cleanMarkdownPreview(note.body)}
                    </span>
                    <span className="mt-2 flex justify-between gap-2 text-m3-label-small text-m3-on-surface-variant">
                      <span>{formatNoteDate(note.updated_at || note.note_date)}</span>
                      {note.folder_id && (
                        <span dir="auto" className="min-w-0 truncate">{folderName.get(note.folder_id) || 'Folder'}</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {!selected && (
        <button
          type="button"
          aria-label="New note"
          data-haptic="selection"
          onClick={() => setParams({ note: crypto.randomUUID(), new: '1' })}
          className="absolute bottom-0 end-0 flex size-14 items-center justify-center rounded-m3-large bg-m3-primary-container text-m3-on-primary-container shadow-lg touch-manipulation"
        >
          <Plus size={24} aria-hidden />
        </button>
      )}

      <AndroidFolderSheet
        open={foldersOpen}
        onOpenChange={setFoldersOpen}
        folders={folders}
        onCreated={(id) => {
          setFilter(id);
          setFoldersOpen(false);
        }}
        // The sheet sits above the confirmation, so it closes first.
        onDelete={(id) => {
          setFoldersOpen(false);
          setFolderToDelete(id);
        }}
      />
      <ConfirmSheet
        isOpen={confirmBulk}
        title="Delete Notes"
        message={`Are you sure you want to delete ${selected?.size ?? 0} note${selected?.size === 1 ? '' : 's'}? This can't be undone.`}
        confirmLabel="Delete"
        onCancel={() => setConfirmBulk(false)}
        onConfirm={() => void bulkDelete()}
        isLoading={bulkBusy}
      />
      <ConfirmSheet
        isOpen={!!folderToDelete}
        title="Delete Folder"
        message="Deleting this folder will unassign notes in it. Proceed?"
        confirmLabel="Delete Folder"
        onCancel={() => setFolderToDelete(null)}
        onConfirm={() => void removeFolder()}
        isLoading={deleteFolder.isPending}
      />
      <BrainDumpModal
        isOpen={dumpTab != null}
        onClose={() => setDumpTab(null)}
        initialTab={dumpTab ?? 'capture'}
        onSavedNote={(id) => {
          setDumpTab(null);
          open(id);
        }}
      />
    </div>
  );
}
