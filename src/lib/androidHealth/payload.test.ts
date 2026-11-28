import { describe, expect, it } from 'vitest';
// The exact JSON HealthMappers.kt builds (pinned by HealthMappersTest on the Java side).
import fixtureRaw from '../../../android/app/src/test/resources/health-payloads.expected.json?raw';
import edgeFunctionSource from '../../../supabase/functions/upload-sleep/index.ts?raw';
import approvals from '../../../loop/APPROVALS.md?raw';

/**
 * Contract between the Android Health Connect sync and its two destinations: the upload-sleep edge
 * function, and the tables queued in loop/APPROVALS.md.
 */
const fixture = JSON.parse(fixtureRaw) as {
  sleep: { user_id: string; segments: Record<string, unknown>[] };
  days: Record<string, unknown>[];
  workouts: Record<string, unknown>[];
};

/** Column names of a `create table` statement in the queued SQL. */
function columns(table: string): string[] {
  const body = new RegExp(`create table if not exists public\\.${table} \\(([\\s\\S]*?)\\n\\s*\\);`).exec(approvals)?.[1] ?? '';
  return body
    .split('\n')
    .map((line) => line.trim().split(/\s+/)[0])
    .filter((word) => word && word !== 'primary');
}

describe('Android health payloads', () => {
  it('sleep segments use the fields and stages upload-sleep reads', () => {
    expect(edgeFunctionSource).toContain('payload.user_id');
    expect(edgeFunctionSource).toContain('payload.segments');
    for (const segment of fixture.sleep.segments) {
      for (const key of ['Started', 'Ended', 'Duration', 'Name']) {
        expect(edgeFunctionSource).toContain(`seg.${key}`);
        expect(segment).toHaveProperty(key);
      }
      expect(edgeFunctionSource).toContain(`'${segment.Name as string}'`);
      // above 1000 the function would read the number as seconds
      expect(segment.Duration).toBeLessThanOrEqual(1000);
    }
  });

  it.each([
    ['health_daily', fixture.days, 'user_id, date'],
    ['health_workouts', fixture.workouts, 'user_id, source_id'],
  ])('%s rows only use columns of the queued table', (table, rows, key) => {
    const known = columns(table);
    expect(known.length).toBeGreaterThan(0);
    for (const row of rows) {
      for (const name of Object.keys(row)) expect(known).toContain(name);
    }
    expect(approvals).toContain(`primary key (${key})`);
    expect(approvals).toContain(`alter table public.${table} enable row level security`);
  });
});
