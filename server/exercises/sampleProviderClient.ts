import type { ExerciseProviderClient } from './providerClient';
import type { NormalizedExercise } from './types';

const LICENSE_NOTE =
  'temporary_sample_data — not licensed for production commercial display; replace before public launch';

/**
 * TEMPORARY. No commercial exercise-video license has been purchased (see
 * the ExerciseDB vs exercisedb.io comparison in the Milestone 1 PR). This
 * client returns hand-written, non-copied placeholder exercises with no
 * video/image URLs, so nothing in the app can be mistaken for licensed
 * media. It exists to prove the provider abstraction end-to-end — a real
 * provider client (e.g. exercisedb.io) implements the exact same interface
 * and nothing outside `server/exercises/` needs to change.
 */
export class SampleProviderClient implements ExerciseProviderClient {
  readonly providerId = 'provider_sample';

  async fetchExercises(): Promise<NormalizedExercise[]> {
    return SAMPLE_EXERCISES;
  }
}

const SAMPLE_EXERCISES: NormalizedExercise[] = [
  {
    id: 'ex_bodyweight_squat',
    externalId: null,
    name: 'Bodyweight Squat',
    instructions:
      'Stand with feet shoulder-width apart. Bend knees and hips to lower into a squat, keeping chest up and knees tracking over toes. Descend until thighs are roughly parallel to the floor, then drive through the heels to stand.',
    equipment: ['none'],
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['hamstrings', 'calves'],
    movementPattern: 'squat',
    difficulty: 'beginner',
    imageUrl: null,
    videoUrl: null,
    licenseMetadata: LICENSE_NOTE,
  },
  {
    id: 'ex_push_up',
    externalId: null,
    name: 'Push-Up',
    instructions:
      'Start in a plank position with hands under shoulders. Lower your chest toward the floor by bending the elbows, keeping the body in a straight line, then press back up to full arm extension.',
    equipment: ['none'],
    primaryMuscles: ['chest', 'triceps'],
    secondaryMuscles: ['shoulders', 'core'],
    movementPattern: 'push',
    difficulty: 'beginner',
    imageUrl: null,
    videoUrl: null,
    licenseMetadata: LICENSE_NOTE,
  },
  {
    id: 'ex_plank',
    externalId: null,
    name: 'Plank',
    instructions:
      'Support your body on forearms and toes with elbows under shoulders. Keep hips level with shoulders and heels, forming a straight line from head to feet. Hold, breathing steadily, without letting the hips sag or pike.',
    equipment: ['none'],
    primaryMuscles: ['core'],
    secondaryMuscles: ['shoulders', 'glutes'],
    movementPattern: 'isometric_hold',
    difficulty: 'beginner',
    imageUrl: null,
    videoUrl: null,
    licenseMetadata: LICENSE_NOTE,
  },
  {
    id: 'ex_glute_bridge',
    externalId: null,
    name: 'Glute Bridge',
    instructions:
      'Lie on your back with knees bent and feet flat on the floor. Drive through your heels to lift your hips until your body forms a straight line from shoulders to knees, squeezing the glutes at the top, then lower with control.',
    equipment: ['none'],
    primaryMuscles: ['glutes'],
    secondaryMuscles: ['hamstrings', 'core'],
    movementPattern: 'hip_hinge',
    difficulty: 'beginner',
    imageUrl: null,
    videoUrl: null,
    licenseMetadata: LICENSE_NOTE,
  },
  {
    id: 'ex_reverse_lunge',
    externalId: null,
    name: 'Reverse Lunge',
    instructions:
      'Stand tall, then step one foot backward and lower until both knees are bent near 90 degrees, front knee tracking over the ankle. Push through the front heel to return to standing, then alternate legs.',
    equipment: ['none'],
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['hamstrings', 'core'],
    movementPattern: 'lunge',
    difficulty: 'intermediate',
    imageUrl: null,
    videoUrl: null,
    licenseMetadata: LICENSE_NOTE,
  },
  {
    id: 'ex_dumbbell_row',
    externalId: null,
    name: 'Dumbbell Bent-Over Row',
    instructions:
      'Hinge at the hips with a slight knee bend, holding a dumbbell in each hand, back flat. Pull the dumbbells toward your hips, squeezing the shoulder blades together, then lower under control.',
    equipment: ['dumbbells'],
    primaryMuscles: ['back'],
    secondaryMuscles: ['biceps', 'shoulders'],
    movementPattern: 'pull',
    difficulty: 'intermediate',
    imageUrl: null,
    videoUrl: null,
    licenseMetadata: LICENSE_NOTE,
  },
  {
    id: 'ex_dead_bug',
    externalId: null,
    name: 'Dead Bug',
    instructions:
      'Lie on your back with arms reaching toward the ceiling and knees bent at 90 degrees. Slowly lower one arm overhead and the opposite leg toward the floor while keeping your lower back pressed down, then return and switch sides.',
    equipment: ['none'],
    primaryMuscles: ['core'],
    secondaryMuscles: ['hip_flexors'],
    movementPattern: 'core_stability',
    difficulty: 'beginner',
    imageUrl: null,
    videoUrl: null,
    licenseMetadata: LICENSE_NOTE,
  },
  {
    id: 'ex_romanian_deadlift',
    externalId: null,
    name: 'Dumbbell Romanian Deadlift',
    instructions:
      'Hold dumbbells in front of your thighs, feet hip-width apart. With a soft knee bend, hinge at the hips and lower the weights along your legs while keeping your back flat, until you feel a stretch in the hamstrings, then drive your hips forward to stand.',
    equipment: ['dumbbells'],
    primaryMuscles: ['hamstrings', 'glutes'],
    secondaryMuscles: ['back'],
    movementPattern: 'hip_hinge',
    difficulty: 'intermediate',
    imageUrl: null,
    videoUrl: null,
    licenseMetadata: LICENSE_NOTE,
  },
];
