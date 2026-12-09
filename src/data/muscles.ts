export type Region =
  | 'upper'
  | 'mid'
  | 'lower'
  | 'front'
  | 'side'
  | 'rear'
  | 'vertical_pull'
  | 'horizontal_pull'
  | 'long_head'
  | 'short_head'
  | 'brachialis'
  | 'lateral_medial'
  | 'hip_hinge'
  | 'knee_flexion'
  | 'gastrocnemius'
  | 'soleus'
  | 'obliques'
  | 'core';

export function canonicalMuscle(word: string): { muscle: string; region?: Region } {
  const key = word.trim().toLowerCase();
  switch (key) {
    case 'abs':
      return { muscle: 'abdominals' };
    case 'upper chest':
      return { muscle: 'chest', region: 'upper' };
    case 'mid chest':
      return { muscle: 'chest', region: 'mid' };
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
    case 'obliques':
      return { muscle: 'abdominals', region: 'obliques' };
    case 'upper abs':
      return { muscle: 'abdominals', region: 'upper' };
    case 'lower abs':
      return { muscle: 'abdominals', region: 'lower' };
    default:
      return { muscle: key };
  }
}

export function regionOf(name: string, muscleWord: string): Region | undefined {
  const { muscle, region } = canonicalMuscle(muscleWord);
  if (region) return region;

  if (muscle === 'chest') {
    // Push-up biomechanics invert bench incline/decline: hands-elevated (incline push-up) biases lower chest,
    // while feet-elevated (decline push-up) biases upper chest.
    if (/\bpush[-\s]*ups?\b/i.test(name)) {
      if (/\binclines?\b/i.test(name)) return 'lower';
      if (/\bdeclines?\b/i.test(name)) return 'upper';
    }
    if (
      /\b(?:inclines?|upper[\s-]*chest|low[\s-]*to[\s-]*high|low[\s-]*cable[\s-]*(?:fly|flye|crossover)|reverse[\s-]*grip[\s-]*bench|landmine[\s-]*(?:chest|press)|clavicular)\b/i.test(
        name,
      )
    ) {
      return 'upper';
    }
    if (
      /\b(?:declines?|dips?|lower[\s-]*chest|high[\s-]*to[\s-]*low|high[\s-]*cable[\s-]*(?:fly|flye|crossover)|costal)\b/i.test(
        name,
      )
    ) {
      return 'lower';
    }
    return name.trim() ? 'mid' : undefined;
  }

  if (muscle === 'shoulders') {
    if (/\b(?:rears?|reverses?|face[\s-]+pulls?|bent[\s-]+over[\s-]+(?:lateral|delt|fly)|posterior)\b/i.test(name)) {
      return 'rear';
    }
    if (/\b(?:laterals?|sides?|upright[\s-]+rows?|medial)\b/i.test(name)) return 'side';
    if (/\b(?:front[\s-]+raises?|militarys?|overheads?|arnold|shoulder[\s-]+press|anterior|push[\s-]+press|landmine[\s-]+press|pike[\s-]+push)\b/i.test(name)) {
      return 'front';
    }
    return undefined;
  }

  if (muscle === 'lats') {
    if (/\b(?:pulldowns?|pull[\s-]*downs?|pull[\s-]*ups?|chin[\s-]*ups?|pullovers?|straight[\s-]*arm)\b/i.test(name)) {
      return 'vertical_pull';
    }
    if (/\brows?\b/i.test(name)) return 'horizontal_pull';
    return undefined;
  }

  if (muscle === 'triceps') {
    if (/\b(?:overhead|skull[\s-]*crushers?|french|lying[\s-]+triceps|incline[\s-]+triceps|katana|jm[\s-]+press)\b/i.test(name)) {
      return 'long_head';
    }
    if (/\b(?:push[\s-]*downs?|press[\s-]*downs?|kickbacks?|close[\s-]*grip|dips?|diamond|rope[\s-]+extension)\b/i.test(name)) {
      return 'lateral_medial';
    }
    return undefined;
  }

  if (muscle === 'biceps') {
    if (/\b(?:hammers?|reverse[\s-]+curls?|zottman|cross[\s-]+body)\b/i.test(name)) return 'brachialis';
    if (/\b(?:preachers?|spiders?|concentrations?|wide[\s-]+grip)\b/i.test(name)) return 'short_head';
    if (/\b(?:inclines?|drag|behind[\s-]+the[\s-]+back|bayesian)\b/i.test(name)) return 'long_head';
    return undefined;
  }

  if (muscle === 'hamstrings') {
    if (/\b(?:curls?|nordic)\b/i.test(name)) return 'knee_flexion';
    if (/\b(?:deadlifts?|rdl|romanian|stiff|good[\s-]+mornings?|hyperextensions?|back[\s-]+extensions?|swings?|glute[\s-]+ham)\b/i.test(name)) {
      return 'hip_hinge';
    }
    return undefined;
  }

  if (muscle === 'calves') {
    if (/\bseated\b/i.test(name)) return 'soleus';
    if (/\b(?:standing|donkey|leg[\s-]+press|calf[\s-]+press|single[\s-]+leg|smith|hack)\b/i.test(name)) {
      return 'gastrocnemius';
    }
    return undefined;
  }

  if (muscle === 'abdominals') {
    if (/\b(?:obliques?|twists?|side[\s-]+planks?|side[\s-]+bends?|woodchops?|pallof|windmill|bicycle)\b/i.test(name)) {
      return 'obliques';
    }
    if (/\b(?:leg[\s-]+raises?|knee[\s-]+raises?|reverse[\s-]+crunch|flutters?|scissors?|v[\s-]+ups?|toe[\s-]+touch|mountain[\s-]+climbers?|dragon[\s-]+flag)\b/i.test(name)) {
      return 'lower';
    }
    if (/\b(?:planks?|wheels?|rollouts?|dead[\s-]+bugs?|hollow|vacuum|bird[\s-]+dog|carries|carry)\b/i.test(name)) {
      return 'core';
    }
    if (/\b(?:crunches?|crunch|sit[\s-]+ups?|cable[\s-]+crunch)\b/i.test(name)) return 'upper';
    return undefined;
  }

  return undefined;
}

const REGION_TITLES: Partial<Record<string, Record<string, string>>> = {
  chest: {
    upper: 'Upper chest',
    mid: 'Mid chest',
    lower: 'Lower chest',
  },
  shoulders: {
    front: 'Front shoulders',
    side: 'Side shoulders',
    rear: 'Rear shoulders',
  },
  lats: {
    vertical_pull: 'Lats (vertical pull)',
    horizontal_pull: 'Lats (rows)',
  },
  triceps: {
    long_head: 'Triceps (long head)',
    lateral_medial: 'Triceps (lateral & medial)',
  },
  biceps: {
    long_head: 'Biceps (long head)',
    short_head: 'Biceps (short head)',
    brachialis: 'Biceps (brachialis)',
  },
  hamstrings: {
    knee_flexion: 'Hamstrings (leg curls)',
    hip_hinge: 'Hamstrings (hip hinge)',
  },
  calves: {
    gastrocnemius: 'Standing calves',
    soleus: 'Seated calves',
  },
  abdominals: {
    upper: 'Upper abs',
    lower: 'Lower abs',
    obliques: 'Obliques',
    core: 'Core stability',
  },
};

const MUSCLE_TITLES: Record<string, string> = {
  abdominals: 'Abs',
  abductors: 'Abductors',
  adductors: 'Inner thighs',
  biceps: 'Biceps',
  calves: 'Calves',
  chest: 'Chest',
  forearms: 'Forearms',
  glutes: 'Glutes',
  hamstrings: 'Hamstrings',
  lats: 'Lats',
  'lower back': 'Lower back',
  'middle back': 'Middle back',
  neck: 'Neck',
  quadriceps: 'Quadriceps',
  shoulders: 'Shoulders',
  traps: 'Traps',
  triceps: 'Triceps',
};

export function muscleTitle(muscle: string): string {
  const canonical = canonicalMuscle(muscle).muscle;
  return MUSCLE_TITLES[canonical] ?? (canonical ? canonical[0].toUpperCase() + canonical.slice(1) : 'Muscle');
}

export function areaLabel(muscle: string, region?: Region): string {
  const canonical = canonicalMuscle(muscle).muscle;
  if (region && REGION_TITLES[canonical]?.[region]) {
    return REGION_TITLES[canonical]![region]!;
  }
  return muscleTitle(canonical);
}

export const SPECIFIC_MUSCLE_OPTIONS = [
  'Upper chest',
  'Mid chest',
  'Lower chest',
  'Front shoulders',
  'Side shoulders',
  'Rear shoulders',
  'Lats',
  'Middle back',
  'Lower back',
  'Traps',
  'Biceps',
  'Triceps',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Forearms',
  'Abs',
  'Obliques',
  'Inner thighs',
  'Abductors',
  'Neck',
] as const;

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
  'mid chest',
  'lower chest',
  'side shoulders',
  'rear shoulders',
  'front shoulders',
  'obliques',
  'upper abs',
  'lower abs',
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
