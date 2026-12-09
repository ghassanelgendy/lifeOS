import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BrainDumpModal } from './BrainDumpModal';

const proposedTasks = Array.from({ length: 53 }, (_, i) => ({
  title: `Brain dump task ${i + 1}`,
  added_to_tasks: false,
}));

const brainDumpNotes = [
  {
    id: 'note-1',
    user_id: 'u1',
    title: 'Dump',
    content: 'Things to do',
    is_brain_dump: true,
    ai_analysis: {
      tasks: proposedTasks,
      habits: [],
      events: [],
    },
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
  },
];

vi.mock('../hooks/useNotes', () => ({
  useNotes: () => ({ data: brainDumpNotes }),
  useCreateNote: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateNote: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useNoteFolders: () => ({ data: [] }),
  useCreateNoteFolder: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('../hooks/useTasks', () => ({
  useTasks: () => ({ data: [] }),
  useCreateTask: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateTag: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useTaskLists: () => ({ data: [] }),
  useTags: () => ({ data: [] }),
}));

vi.mock('../hooks/useHabits', () => ({
  useHabits: () => ({ data: [] }),
  useCreateHabit: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('../hooks/useCalendar', () => ({
  useCalendarEvents: () => ({ data: [] }),
  useCreateCalendarEvent: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('../hooks/useSleep', () => ({
  useSleepMetrics: () => ({ avgBedtimeMinutes: null }),
}));

vi.mock('../lib/nativeBridge', () => ({
  triggerHaptics: vi.fn(),
}));

describe('BrainDumpModal tab bar', () => {
  it('marks tabs and multi-digit count badges as non-wrapping and non-shrinking', () => {
    render(<BrainDumpModal isOpen onClose={vi.fn()} />);

    const tasksTab = screen.getByRole('button', { name: /Tasks.*53/i });
    const tabBar = tasksTab.parentElement;
    expect(tabBar?.hasAttribute('data-nowrap-tabs')).toBe(true);
    expect(tasksTab.className).toContain('whitespace-nowrap');
    expect(tasksTab.className).toContain('shrink-0');
    expect(tasksTab.className).toContain('[overflow-wrap:normal]');

    const badge = screen.getByText('53');
    expect(badge.className).toContain('whitespace-nowrap');
    expect(badge.className).toContain('shrink-0');
    expect(badge.className).toContain('tabular-nums');
    expect(badge.className).not.toContain('py-0.2');
  });
});
