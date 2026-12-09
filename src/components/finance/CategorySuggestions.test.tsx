import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CategorySuggestions } from './CategorySuggestions';
import { useToastStore } from '../ui/Toast';
import type { CategoryChange } from '../../lib/finance/recategorize';
import type { Transaction } from '../../types/schema';

const api = vi.hoisted(() => ({ loadHistory: vi.fn(), loadRules: vi.fn(), apply: vi.fn() }));
vi.mock('../../hooks/useFinance', () => ({ useRecategorize: () => api }));

const tx = (id: string, entity: string, category: string) =>
  ({ id, entity, category, type: 'expense', date: '2026-01-10', amount: 50 }) as unknown as Transaction;

const rows = [tx('edited', 'Zorblat 1', 'other_expense'), tx('default', 'Zorblat 2', 'other_expense'), tx('by-hand', 'Zorblat 3', 'health')];

describe('CategorySuggestions', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] });
    api.apply.mockReset();
    api.apply.mockImplementation(async (changes: CategoryChange[]) => ({ applied: changes, skipped: [], failed: [] }));
    api.loadHistory.mockResolvedValue(rows);
    api.loadRules.mockResolvedValue([]);
  });

  it('after a correction, preselects only default rows, writes on tap and can undo', async () => {
    const done = vi.fn();
    render(
      <CategorySuggestions
        transactions={rows}
        correction={{ prev: rows[0], data: { category: 'food' } }}
        onCorrectionDone={done}
        showButton={false}
      />,
    );
    await screen.findByText('Zorblat 2');
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(boxes.map((b) => b.checked)).toEqual([true, false]);
    expect(screen.queryByText('Zorblat 1')).toBeNull();
    expect(api.apply).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Apply selected'));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(api.apply).toHaveBeenCalledWith([{ id: 'default', from: 'other_expense', to: 'food' }]);

    const undo = useToastStore.getState().toasts.find((t) => t.actionLabel === 'Undo')!;
    undo.onAction!();
    await waitFor(() =>
      expect(api.apply).toHaveBeenLastCalledWith([{ id: 'default', from: 'food', to: 'other_expense' }]),
    );
  });

  it('"Only this one" changes nothing else', async () => {
    const done = vi.fn();
    render(
      <CategorySuggestions transactions={rows} correction={{ prev: rows[0], data: { category: 'food' } }} onCorrectionDone={done} showButton={false} />,
    );
    fireEvent.click(await screen.findByText('Only this one'));
    expect(done).toHaveBeenCalled();
    expect(api.apply).not.toHaveBeenCalled();
  });

  it('hides the button when there are no suggestions', async () => {
    api.loadHistory.mockResolvedValue([tx('a', 'Zorblat', 'other_expense')]);
    render(<CategorySuggestions transactions={[tx('a', 'Zorblat', 'other_expense')]} correction={null} onCorrectionDone={() => {}} showButton />);
    await waitFor(() => expect(api.loadRules).toHaveBeenCalled());
    expect(screen.queryByText('Suggested categories')).toBeNull();
  });

  it('reports a partial failure', async () => {
    api.apply.mockImplementation(async (changes: CategoryChange[]) => ({ applied: [], skipped: [], failed: changes }));
    api.loadHistory.mockResolvedValue([tx('a', 'TALABAT', 'other_expense')]);
    render(<CategorySuggestions transactions={[]} correction={null} onCorrectionDone={() => {}} showButton />);
    fireEvent.click(await screen.findByText('Suggested categories'));
    await screen.findByText('TALABAT');
    fireEvent.click(screen.getByText('Apply selected'));
    await waitFor(() =>
      expect(useToastStore.getState().toasts.map((t) => t.message)).toEqual(['Could not update 1 transactions']),
    );
  });
});
