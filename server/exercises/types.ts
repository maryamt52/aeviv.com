/**
 * Internal, provider-agnostic exercise shape. Every provider client
 * normalizes into this before it ever touches the `exercises` table — the
 * REST routes and the workout system only ever see this shape, never a
 * vendor-specific payload. That's what makes the provider swappable.
 */
export interface NormalizedExercise {
  id: string;
  externalId: string | null;
  name: string;
  instructions: string;
  equipment: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  movementPattern: string | null;
  difficulty: 'beginner' | 'intermediate' | 'advanced' | null;
  imageUrl: string | null;
  videoUrl: string | null;
  licenseMetadata: string;
}
