export type SupersetLinkable = {
  supersetWithNext?: boolean;
};

export type SupersetGroup<T> = {
  indices: number[];
  exercises: T[];
  isSuperset: boolean;
  label: string | null;
};

export type CruiseSlot = {
  exerciseIdx: number;
  setIdx: number;
  groupIdx: number;
  isSuperset: boolean;
  label: string | null;
  supersetPosition: number;
  supersetSize: number;
  isLastOfRound: boolean;
};

function supersetLabel(index: number) {
  if (index < 26) return `Superset ${String.fromCharCode(65 + index)}`;
  return `Superset ${index + 1}`;
}

export function buildSupersetGroups<T extends SupersetLinkable>(exercises: T[]): SupersetGroup<T>[] {
  const groups: SupersetGroup<T>[] = [];
  let supersetCount = 0;
  let i = 0;

  while (i < exercises.length) {
    const indices = [i];
    while (
      exercises[indices[indices.length - 1]]?.supersetWithNext &&
      indices[indices.length - 1] + 1 < exercises.length
    ) {
      indices.push(indices[indices.length - 1] + 1);
    }
    const isSuperset = indices.length > 1;
    groups.push({
      indices,
      exercises: indices.map(idx => exercises[idx]),
      isSuperset,
      label: isSuperset ? supersetLabel(supersetCount++) : null,
    });
    i = indices[indices.length - 1] + 1;
  }

  return groups;
}

export function validateSupersetSets<T extends SupersetLinkable>(
  exercises: T[],
  getSetCount: (exercise: T) => number
): string | null {
  for (const group of buildSupersetGroups(exercises)) {
    if (!group.isSuperset) continue;
    const counts = group.exercises.map(getSetCount);
    if (counts.some(count => count !== counts[0])) {
      return `${group.label}: all exercises must have the same number of sets.`;
    }
  }
  return null;
}

export function normalizeSupersetFlags<T extends SupersetLinkable>(exercises: T[]): T[] {
  const last = exercises.length - 1;
  if (last < 0 || !exercises[last].supersetWithNext) return exercises;
  return exercises.map((ex, i) => (i === last ? { ...ex, supersetWithNext: false } : ex));
}

export function removeExerciseAt<T extends SupersetLinkable>(exercises: T[], index: number): T[] {
  const target = exercises[index];
  const result = exercises.filter((_, i) => i !== index);

  if (index > 0 && target && !target.supersetWithNext && result[index - 1]?.supersetWithNext) {
    result[index - 1] = { ...result[index - 1], supersetWithNext: false };
  }

  const last = result.length - 1;
  if (last >= 0 && result[last].supersetWithNext) {
    result[last] = { ...result[last], supersetWithNext: false };
  }

  return result;
}

export function buildCruiseSequence<T extends SupersetLinkable & { sets?: unknown[] }>(
  exercises: T[]
): CruiseSlot[] {
  const sequence: CruiseSlot[] = [];
  const groups = buildSupersetGroups(exercises);

  groups.forEach((group, groupIdx) => {
    const rounds = group.indices.reduce((max, idx) => {
      const sets = exercises[idx]?.sets;
      return Math.max(max, Array.isArray(sets) ? sets.length : 0);
    }, 0);

    for (let setIdx = 0; setIdx < rounds; setIdx++) {
      const members = group.indices.filter(idx => {
        const sets = exercises[idx]?.sets;
        return Array.isArray(sets) && setIdx < sets.length;
      });

      members.forEach((exerciseIdx, position) => {
        sequence.push({
          exerciseIdx,
          setIdx,
          groupIdx,
          isSuperset: group.isSuperset,
          label: group.label,
          supersetPosition: position + 1,
          supersetSize: group.indices.length,
          isLastOfRound: position === members.length - 1,
        });
      });
    }
  });

  return sequence;
}

export type TemplateExercise = SupersetLinkable & {
  name: string;
  sets?: number;
  reps?: number;
  maxReps?: boolean;
  weight?: number;
  reps_per_round?: number;
  distance?: string;
  duration?: number;
  zone?: string;
};

export type LogExercise = SupersetLinkable & {
  exerciseName: string;
  sets: { reps: number; weight: number }[];
};

export function templateExercisesToLogExercises(exercises: any[]): LogExercise[] {
  return exercises.map((ex: any) => ({
    exerciseName: ex.name,
    sets: Array.from({ length: ex.sets || 3 }, () => ({ reps: ex.reps || 0, weight: ex.weight || 0 })),
    supersetWithNext: ex.supersetWithNext || undefined,
  }));
}
