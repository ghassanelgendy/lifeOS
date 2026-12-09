import { describe, expect, it } from 'vitest';
import { areaLabel, canonicalMuscle, musclesForGroup, regionOf } from './muscles';

describe('muscles', () => {
  it('maps canonical muscles and regions', () => {
    expect(canonicalMuscle('abs')).toEqual({ muscle: 'abdominals' });
    expect(canonicalMuscle('upper chest')).toEqual({ muscle: 'chest', region: 'upper' });
    expect(canonicalMuscle('mid chest')).toEqual({ muscle: 'chest', region: 'mid' });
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

  it('infers specific regions from muscle word or exercise name accurately', () => {
    expect(regionOf('Incline Dumbbell Press', 'chest')).toBe('upper');
    expect(regionOf('Low-to-High Cable Fly', 'chest')).toBe('upper');
    expect(regionOf('Reverse-Grip Bench Press', 'chest')).toBe('upper');
    expect(regionOf('Decline Push-Up', 'chest')).toBe('upper');
    expect(regionOf('Incline Push-Up', 'chest')).toBe('lower');
    expect(regionOf('Chest Dips', 'chest')).toBe('lower');
    expect(regionOf('Decline Barbell Bench Press', 'chest')).toBe('lower');
    expect(regionOf('Barbell Bench Press', 'chest')).toBe('mid');

    expect(regionOf('Face Pull', 'shoulders')).toBe('rear');
    expect(regionOf('Side Lateral Raise', 'shoulders')).toBe('side');
    expect(regionOf('Standing Military Press', 'shoulders')).toBe('front');
    expect(regionOf('Barbell Front Raises', 'shoulders')).toBe('front');
    expect(regionOf('Reverse Overhead Press', 'shoulders')).toBe('rear');
    expect(regionOf('Flat Press', 'upper chest')).toBe('upper');

    expect(regionOf('Incline Dumbbell Curl', 'biceps')).toBe('long_head');
    expect(regionOf('Hammer Curl', 'biceps')).toBe('brachialis');
    expect(regionOf('Overhead Cable Tricep Extension', 'triceps')).toBe('long_head');
    expect(regionOf('Tricep Rope Pushdown', 'triceps')).toBe('lateral_medial');
    expect(regionOf('Romanian Deadlift', 'hamstrings')).toBe('hip_hinge');
    expect(regionOf('Seated Leg Curl', 'hamstrings')).toBe('knee_flexion');
    expect(regionOf('Seated Calf Raise', 'calves')).toBe('soleus');
    expect(regionOf('Standing Calf Raise', 'calves')).toBe('gastrocnemius');
    expect(regionOf('Hanging Leg Raise', 'abdominals')).toBe('lower');
    expect(regionOf('Russian Twist', 'abdominals')).toBe('obliques');
  });

  it('formats area labels cleanly', () => {
    expect(areaLabel('chest', 'upper')).toBe('Upper chest');
    expect(areaLabel('chest', 'mid')).toBe('Mid chest');
    expect(areaLabel('shoulders', 'rear')).toBe('Rear shoulders');
    expect(areaLabel('triceps', 'long_head')).toBe('Triceps (long head)');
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
