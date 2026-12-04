import { describe, expect, it } from 'vitest';
import { canonicalMuscle, musclesForGroup, regionOf } from './muscles';

describe('muscles', () => {
  it('maps canonical muscles and regions', () => {
    expect(canonicalMuscle('abs')).toEqual({ muscle: 'abdominals' });
    expect(canonicalMuscle('upper chest')).toEqual({ muscle: 'chest', region: 'upper' });
    expect(canonicalMuscle('lower chest')).toEqual({ muscle: 'chest', region: 'lower' });
    expect(canonicalMuscle('front shoulders')).toEqual({ muscle: 'shoulders', region: 'front' });
    expect(canonicalMuscle('side shoulders')).toEqual({ muscle: 'shoulders', region: 'side' });
    expect(canonicalMuscle('rear shoulders')).toEqual({ muscle: 'shoulders', region: 'rear' });
    expect(canonicalMuscle('serratus')).toEqual({ muscle: 'chest' });
    expect(canonicalMuscle('upper back')).toEqual({ muscle: 'middle back' });
    expect(canonicalMuscle('  Upper Chest  ')).toEqual({ muscle: 'chest', region: 'upper' });
    expect(canonicalMuscle('Chest')).toEqual({ muscle: 'chest' });
    expect(canonicalMuscle('quadriceps')).toEqual({ muscle: 'quadriceps' });
  });

  it('infers regions from muscle word or exercise name', () => {
    expect(regionOf('Incline Dumbbell Press', 'chest')).toBe('upper');
    expect(regionOf('Face Pull', 'shoulders')).toBe('rear');
    expect(regionOf('Chest Dips', 'chest')).toBe('lower');
    expect(regionOf('Decline Barbell Bench Press', 'chest')).toBe('lower');
    expect(regionOf('Side Lateral Raise', 'shoulders')).toBe('side');
    expect(regionOf('Standing Military Press', 'shoulders')).toBe('front');
    expect(regionOf('Barbell Front Raises', 'shoulders')).toBe('front');
    expect(regionOf('Reverse Overhead Press', 'shoulders')).toBe('rear');
    expect(regionOf('Flat Press', 'upper chest')).toBe('upper');
    expect(regionOf('Incline Dumbbell Curl', 'biceps')).toBeUndefined();
  });

  it('maps muscle groups to target muscles', () => {
    expect(musclesForGroup('Back')).toEqual(['lats', 'middle back']);
    expect(musclesForGroup('Legs')).toEqual([]);
    expect(musclesForGroup('Inner thighs')).toEqual(['adductors']);
    expect(musclesForGroup('Abs')).toEqual(['abdominals']);
    expect(musclesForGroup('Upper back')).toEqual(['middle back']);
    expect(musclesForGroup('Upper chest')).toEqual(['upper chest']);
    expect(musclesForGroup('Chest')).toEqual(['chest']);
    expect(musclesForGroup('Unknown')).toEqual([]);
  });
});
