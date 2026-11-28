import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Notes from './Notes.android';

const mocks = vi.hoisted(() => ({
  notes: [] as unknown[],
  tasks: [] as unknown[],
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  pin: vi.fn(),
  toggleTask: vi.fn(),
}));

vi.mock('../hooks/useNotes', () => ({
  useNotes: () => ({ data: mocks.notes, isLoading: false }),
  useNoteFolders: () => ({ data: [] }),
  useCreateNote: () => ({ mutateAsync: mocks.create }),
  useUpdateNote: () => ({ mutateAsync: mocks.update }),
  useDeleteNote: () => ({ mutateAsync: mocks.remove, isPending: false }),
  useTogglePinNote: () => ({ mutate: mocks.pin }),
  useCreateNoteFolder: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateNoteFolder: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteNoteFolder: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('../hooks/useTasks', () => ({
  useTasks: () => ({ data: mocks.tasks }),
  useToggleTask: () => ({ mutate: mocks.toggleTask }),
}));
vi.mock('../lib/ai', () => ({ askAI: vi.fn() }));
vi.mock('../components/BrainDumpModal', () => ({ BrainDumpModal: () => null }));
vi.mock('../components/BrainDumpGraphView', () => ({ BrainDumpGraphView: () => null }));
vi.mock('../components/AINoteOrganizerSheet', () => ({ AINoteOrganizerSheet: () => null }));
vi.mock('../components/AttachmentManager', () => ({ AttachmentManager: () => null }));

function Probe() {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <>
      <p data-testid="search">{search}</p>
      <button onClick={() => navigate(-1)}>system back</button>
    </>
  );
}

const renderNotes = () =>
  render(
    <MemoryRouter initialEntries={['/notes']}>
      <Notes />
      <Probe />
    </MemoryRouter>,
  );

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const saved = {
  id: 'n1',
  title: 'Shopping',
  body: '- [ ] Milk',
  note_date: '2026-01-02',
  folder_id: null,
  attachments: [],
};

describe('Notes (android)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.notes = [saved];
    mocks.tasks = [];
    mocks.create.mockResolvedValue({});
    mocks.update.mockResolvedValue({});
    mocks.remove.mockResolvedValue(true);
  });

  it('opens a note and goes back without writing anything', () => {
    renderNotes();
    click(/Shopping/);
    expect(screen.getByTestId('search').textContent).toBe('?note=n1');
    click('system back');
    expect(screen.getByRole('searchbox', { name: 'Search notes' })).toBeTruthy();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('saves a new note when the user leaves it', () => {
    renderNotes();
    click('New note');
    type('Note text', 'Remember the keys');
    click('system back');
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create.mock.calls[0][0]).toMatchObject({ title: 'Remember the keys', body: 'Remember the keys' });
    expect(mocks.create.mock.calls[0][0].id).toBeTruthy();
  });

  it('creates once, then updates, and ignores an empty new note', async () => {
    renderNotes();
    click('New note');
    click('system back');
    expect(mocks.create).not.toHaveBeenCalled();

    click('New note');
    type('Title', 'Plan');
    click('Save');
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Saved'));
    type('Note text', 'more');
    click('system back');
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledTimes(1);
  });

  it('does not save a note again after deleting it', async () => {
    renderNotes();
    click(/Shopping/);
    type('Title', 'Changed');
    click('Delete note');
    click('Delete');
    await waitFor(() => expect(screen.getByRole('searchbox')).toBeTruthy());
    expect(mocks.remove).toHaveBeenCalledWith('n1');
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('ticks a checklist item from the preview', async () => {
    renderNotes();
    click(/Shopping/);
    fireEvent.click(screen.getByText('Milk'));
    await waitFor(() => expect(mocks.update).toHaveBeenCalled());
    expect(mocks.update.mock.calls[0][0].data.body).toBe('- [x] Milk');
  });

  it('leaves the body write to a linked task', async () => {
    mocks.tasks = [{ id: 't1', title: 'Milk', is_completed: false, source_note_id: 'n1' }];
    renderNotes();
    click(/Shopping/);
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() => expect(mocks.toggleTask).toHaveBeenCalledWith('t1'));
    click('system back');
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('selects notes and deletes them after confirming', async () => {
    renderNotes();
    click('Select');
    click(/Shopping/);
    click('Delete selected');
    click('Delete');
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith('n1'));
  });
});
