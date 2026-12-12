import { describe, expect, it } from 'vitest';
import { latestChange, type BodyMeasurement } from './measurements';

const row = (date: string, waist: number | null, arm: number | null = null): BodyMeasurement =>
  ({ id: date, date, waist_cm: waist, chest_cm: null, arm_cm: arm, thigh_cm: null });

describe('latestChange', () => {
  const rows = [row('2026-12-11', 84.2), row('2026-11-27', null, 36), row('2026-11-13', 85.5)];

  it('compares with the previous entry that has the measure', () =>
    expect(latestChange(rows, 'waist_cm')).toEqual({ value: 84.2, change: -1.3 }));
  it('has no change after a single entry', () =>
    expect(latestChange(rows, 'arm_cm')).toEqual({ value: 36, change: null }));
  it('is null when never measured', () => expect(latestChange(rows, 'chest_cm')).toBeNull());
});
