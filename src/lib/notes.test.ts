import { describe, expect, it } from 'vitest';
import {
  ALL_NOTES,
  BRAIN_DUMP_NOTES,
  NO_FOLDER,
  PINNED_NOTES,
  draftFromNote,
  draftPayload,
  emptyDraft,
  filterNotes,
  hasDraftContent,
  isSameDraft,
  noteTitle,
  setChecklistItem,
} from './notes';
import type { Note } from '../types/schema';

const note = (id: string, over: Partial<Note> = {}) =>
  ({ id, title: id, body: '', note_date: '2026-01-01', folder_id: null, ...over }) as Note;

const notes = [
  note('old'),
  note('new', { note_date: '2026-03-01', folder_id: 'f1', body: 'Groceries' }),
  note('pinned', { is_pinned: true }),
  note('dump', { is_brain_dump: true, note_date: '2026-02-01' }),
];
const ids = (filter: string, search = '') => filterNotes(notes, filter, search).map((n) => n.id);

describe('filterNotes', () => {
  it('puts pinned first, then newest', () => {
    expect(ids(ALL_NOTES)).toEqual(['pinned', 'new', 'dump', 'old']);
  });

  it('applies smart filters, folders and search', () => {
    expect(ids(PINNED_NOTES)).toEqual(['pinned']);
    expect(ids(BRAIN_DUMP_NOTES)).toEqual(['dump']);
    expect(ids(NO_FOLDER)).toEqual(['pinned', 'dump', 'old']);
    expect(ids('f1')).toEqual(['new']);
    expect(ids(ALL_NOTES, ' grocer ')).toEqual(['new']);
  });
});

describe('setChecklistItem', () => {
  it('ticks and unticks only the matching item', () => {
    const body = '- [ ] Buy milk (2l)\n- [ ] Call mum';
    const ticked = setChecklistItem(body, 'Buy milk (2l)', true);
    expect(ticked).toBe('- [x] Buy milk (2l)\n- [ ] Call mum');
    expect(setChecklistItem(ticked, 'Buy milk (2l)', false)).toBe(body);
  });
});

describe('drafts', () => {
  it('does not treat a freshly opened note as changed', () => {
    const n = note('a', { note_date: null as unknown as string });
    expect(isSameDraft(draftFromNote(n), draftFromNote(n))).toBe(true);
  });

  it('starts a new note inside the current filter', () => {
    expect(emptyDraft('f1').folderId).toBe('f1');
    expect(emptyDraft(PINNED_NOTES).folderId).toBe(NO_FOLDER);
    expect(emptyDraft(BRAIN_DUMP_NOTES).isBrainDump).toBe(true);
    expect(hasDraftContent(emptyDraft())).toBe(false);
  });

  it('builds the row, deriving a title and clearing the no-folder marker', () => {
    const row = draftPayload({ ...emptyDraft(), body: 'First line\nmore' });
    expect(row.title).toBe('First line');
    expect(row.folder_id).toBeNull();
    expect(noteTitle('', '', true, '2026-03-05')).toBe('5/3');
  });
});
