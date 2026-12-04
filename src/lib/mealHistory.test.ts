import { beforeEach, describe, expect, it, vi } from 'vitest';
import { keepHistory } from './mealHistory';

const rpc = vi.fn();
vi.mock('./supabase', () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }));

describe('keepHistory', () => {
  beforeEach(() => rpc.mockReset());

  it('passes the id and today', async () => {
    rpc.mockResolvedValue({ error: null });
    expect(await keepHistory('snapshot_food_history', { p_food_id: 'f' })).toEqual({ error: null });
    expect(rpc).toHaveBeenCalledWith('snapshot_food_history', {
      p_food_id: 'f', p_today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
  });

  it('lets the edit go ahead before the migration, and stops it on any other failure', async () => {
    rpc.mockResolvedValue({ error: { code: 'PGRST202' } });
    expect((await keepHistory('snapshot_meal_history', { p_meal_id: 'm' })).error).toBeNull();
    rpc.mockResolvedValue({ error: { code: '57014' } });
    expect((await keepHistory('snapshot_meal_history', { p_meal_id: 'm' })).error).toEqual({ code: '57014' });
  });
});
