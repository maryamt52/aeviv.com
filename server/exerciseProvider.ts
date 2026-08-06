import type { Exercise } from './routes/exercises';

interface ExerciseDbExercise {
  bodyPart: string;
  equipment: string;
  gifUrl: string;
  id: string;
  name: string;
  target: string;
  secondaryMuscles?: string[];
  instructions?: string[];
  difficulty?: string;
}

export function normalizeExerciseDbExercise(input: ExerciseDbExercise): Exercise {
  return {
    id: `exercisedb:${input.id}`,
    provider: 'exercisedb',
    providerExerciseId: input.id,
    name: input.name,
    bodyPart: input.bodyPart,
    targetMuscle: input.target,
    equipment: input.equipment,
    difficulty: input.difficulty ?? null,
    instructions: input.instructions ?? [],
    mediaType: 'gif',
    mediaUrl: input.gifUrl,
    thumbnailUrl: null,
    attribution: 'ExerciseDB',
  };
}
