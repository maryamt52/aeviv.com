import type { Db } from '../db/client';
import { exerciseProviders, exercises } from '../db/schema';
import { eq } from 'drizzle-orm';
import type { NormalizedExercise } from './types';

/**
 * What every exercise data source implements. A future ExerciseDB.io client
 * (or any other licensed provider) plugs in here — the routes and workout
 * system never change, because they only ever read from the `exercises`
 * table this interface populates, not from a provider's API shape directly.
 */
export interface ExerciseProviderClient {
  /** Stable id of this provider's row in `exercise_providers`. */
  readonly providerId: string;
  /** Fetch + normalize this provider's current exercise list. No network/DB writes here. */
  fetchExercises(): Promise<NormalizedExercise[]>;
}

/**
 * Idempotently upserts a provider's normalized exercises into the DB. Same
 * sync path every provider will use — swapping providers means writing a new
 * ExerciseProviderClient, not touching this function or anything downstream.
 */
export async function syncExerciseProvider(
  db: Db,
  client: ExerciseProviderClient,
): Promise<{ imported: number }> {
  const normalized = await client.fetchExercises();
  const now = new Date().toISOString();

  for (const ex of normalized) {
    await db
      .insert(exercises)
      .values({
        id: ex.id,
        providerId: client.providerId,
        externalId: ex.externalId,
        name: ex.name,
        instructions: ex.instructions,
        equipment: JSON.stringify(ex.equipment),
        primaryMuscles: JSON.stringify(ex.primaryMuscles),
        secondaryMuscles: JSON.stringify(ex.secondaryMuscles),
        movementPattern: ex.movementPattern,
        difficulty: ex.difficulty,
        imageUrl: ex.imageUrl,
        videoUrl: ex.videoUrl,
        licenseMetadata: ex.licenseMetadata,
        syncStatus: 'synced',
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: exercises.id,
        set: {
          name: ex.name,
          instructions: ex.instructions,
          equipment: JSON.stringify(ex.equipment),
          primaryMuscles: JSON.stringify(ex.primaryMuscles),
          secondaryMuscles: JSON.stringify(ex.secondaryMuscles),
          movementPattern: ex.movementPattern,
          difficulty: ex.difficulty,
          imageUrl: ex.imageUrl,
          videoUrl: ex.videoUrl,
          licenseMetadata: ex.licenseMetadata,
          syncStatus: 'synced',
          updatedAt: now,
        },
      });
  }

  return { imported: normalized.length };
}

export async function ensureProviderRow(
  db: Db,
  id: string,
  name: string,
  type: 'sample' | 'licensed',
  attributionText: string | null,
) {
  const [existing] = await db.select().from(exerciseProviders).where(eq(exerciseProviders.id, id)).limit(1);
  if (existing) return;
  await db.insert(exerciseProviders).values({
    id,
    name,
    type,
    attributionText,
    createdAt: new Date().toISOString(),
  });
}
