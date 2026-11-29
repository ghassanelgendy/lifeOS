/** Android APK: create, rename and delete note folders. */
import { useState, type FormEvent } from 'react';
import { clsx } from 'clsx';
import { Check, Folder, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCreateNoteFolder, useUpdateNoteFolder } from '../../hooks/useNotes';
import { useBackLayer } from '../../lib/backStack';
import { BottomSheet } from '../m3/BottomSheet';
import type { NoteFolder } from '../../types/schema';

const ICON_BUTTON =
  'flex size-12 shrink-0 items-center justify-center rounded-m3-full text-m3-on-surface-variant touch-manipulation active:bg-m3-on-surface/10 disabled:opacity-40';
const INPUT =
  'min-h-12 min-w-0 flex-1 rounded-m3-small border border-m3-outline bg-transparent px-3 text-m3-body-large text-m3-on-surface';

interface AndroidFolderSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folders: NoteFolder[];
  onCreated: (folderId: string) => void;
  onDelete: (folderId: string) => void;
}

export function AndroidFolderSheet({ open, onOpenChange, folders, onCreated, onDelete }: AndroidFolderSheetProps) {
  const createFolder = useCreateNoteFolder();
  const updateFolder = useUpdateNoteFolder();
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useBackLayer(open && editing != null, () => setEditing(null));

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name || createFolder.isPending) return;
    setError(null);
    try {
      const folder = await createFolder.mutateAsync({ name, sort_order: folders.length });
      setNewName('');
      onCreated(folder.id);
    } catch {
      setError('Couldn’t create the folder. Check your connection.');
    }
  };

  const rename = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing?.name.trim()) return;
    setError(null);
    try {
      await updateFolder.mutateAsync(editing);
      setEditing(null);
    } catch {
      setError('Couldn’t rename the folder. Check your connection.');
    }
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Folders">
      <ul>
        {folders.map((folder) => (
          <li key={folder.id} className="flex min-h-14 items-center gap-1">
            {editing?.id === folder.id ? (
              <form onSubmit={(e) => void rename(e)} className="flex flex-1 items-center gap-1 ps-3">
                <input
                  autoFocus
                  aria-label="Folder name"
                  value={editing.name}
                  onChange={(e) => setEditing({ id: folder.id, name: e.target.value })}
                  className={INPUT}
                />
                <button type="submit" aria-label="Save folder name" className={ICON_BUTTON} disabled={updateFolder.isPending}>
                  <Check size={24} aria-hidden />
                </button>
              </form>
            ) : (
              <>
                <Folder size={24} className="ms-3 shrink-0 text-m3-on-surface-variant" aria-hidden />
                <span dir="auto" className="min-w-0 flex-1 truncate px-3 text-m3-body-large">{folder.name}</span>
                <button
                  type="button"
                  aria-label={`Rename ${folder.name}`}
                  className={ICON_BUTTON}
                  onClick={() => setEditing({ id: folder.id, name: folder.name })}
                >
                  <Pencil size={20} aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${folder.name}`}
                  className={ICON_BUTTON}
                  onClick={() => onDelete(folder.id)}
                >
                  <Trash2 size={20} aria-hidden />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => void create(e)} className="flex items-center gap-2 px-3 py-2">
        <input
          aria-label="New folder name"
          placeholder="New folder"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className={INPUT}
        />
        <button
          type="submit"
          aria-label="Create folder"
          disabled={!newName.trim() || createFolder.isPending}
          className={clsx(ICON_BUTTON, 'bg-m3-secondary-container')}
        >
          <Plus size={24} aria-hidden />
        </button>
      </form>
      {error && (
        <p role="alert" className="px-3 pb-2 text-m3-body-medium text-m3-error">
          {error}
        </p>
      )}
    </BottomSheet>
  );
}
