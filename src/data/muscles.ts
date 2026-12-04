export type Region = 'upper' | 'lower' | 'front' | 'side' | 'rear';

export function canonicalMuscle(word: string): { muscle: string; region?: Region } {
  const key = word.trim().toLowerCase();
  switch (key) {
    case 'abs':
      return { muscle: 'abdominals' };
    case 'upper chest':
      return { muscle: 'chest', region: 'upper' };
    case 'lower chest':
      return { muscle: 'chest', region: 'lower' };
    case 'front shoulders':
      return { muscle: 'shoulders', region: 'front' };
    case 'side shoulders':
      return { muscle: 'shoulders', region: 'side' };
    case 'rear shoulders':
      return { muscle: 'shoulders', region: 'rear' };
    case 'serratus':
      return { muscle: 'chest' };
    case 'upper back':
      return { muscle: 'middle back' };
    default:
      return { muscle: key };
  }
}

export function regionOf(name: string, muscleWord: string): Region | undefined {
  const { muscle, region } = canonicalMuscle(muscleWord);
  if (region) return region;
  if (muscle === 'chest') {
    if (/\binclines?\b/i.test(name)) return 'upper';
    if (/\b(?:declines?|dips?)\b/i.test(name)) return 'lower';
    return undefined;
  }
  if (muscle === 'shoulders') {
    if (/\b(?:rears?|reverses?|face[\s-]+pulls?)\b/i.test(name)) return 'rear';
    if (/\b(?:laterals?|sides?)\b/i.test(name)) return 'side';
    if (/\b(?:front[\s-]+raises?|militarys?|overheads?)\b/i.test(name)) return 'front';
    return undefined;
  }
  return undefined;
}

const IDENTITY_GROUPS = new Set([
  'chest',
  'lower back',
  'shoulders',
  'traps',
  'biceps',
  'triceps',
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'forearms',
  'neck',
  'lats',
  'middle back',
  'adductors',
  'abductors',
  'abdominals',
  'upper chest',
  'lower chest',
  'side shoulders',
  'rear shoulders',
  'front shoulders',
]);

export function musclesForGroup(group: string): string[] {
  const key = group.trim().toLowerCase();
  switch (key) {
    case 'back':
      return ['lats', 'middle back'];
    case 'inner thighs':
      return ['adductors'];
    case 'abs':
      return ['abdominals'];
    case 'upper back':
      return ['middle back'];
    case 'legs':
      return [];
    default:
      return IDENTITY_GROUPS.has(key) ? [key] : [];
  }
}
