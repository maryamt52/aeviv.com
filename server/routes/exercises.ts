import { Hono } from 'hono';
import { like, or } from 'drizzle-orm';
import { getDb } from '../db/client';
import { exercises } from '../db/schema';
import { requireAuth, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

export interface Exercise {
  id: string;
  provider: string;
  providerExerciseId: string | null;
  name: string;
  bodyPart: string;
  targetMuscle: string;
  equipment: string;
  difficulty: string | null;
  instructions: string[];
  mediaType: 'video' | 'gif';
  mediaUrl: string;
  thumbnailUrl: string | null;
  attribution: string | null;
}

const route = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

route.use('*', requireAuth);

function parseInstructions(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function toExercise(row: typeof exercises.$inferSelect): Exercise {
  return {
    id: row.id,
    provider: row.provider,
    providerExerciseId: row.providerExerciseId,
    name: row.name,
    bodyPart: row.bodyPart,
    targetMuscle: row.targetMuscle,
    equipment: row.equipment,
    difficulty: row.difficulty,
    instructions: parseInstructions(row.instructions),
    mediaType: row.mediaType,
    mediaUrl: row.mediaUrl,
    thumbnailUrl: row.thumbnailUrl,
    attribution: row.attribution,
  };
}

route.get('/', async (c) => {
  const db = getDb(c.env);
  const query = c.req.query('q')?.trim();
  const filter = query ? `%${query}%` : undefined;

  const rows = filter
    ? await db
        .select()
        .from(exercises)
        .where(
          or(
            like(exercises.name, filter),
            like(exercises.targetMuscle, filter),
            like(exercises.equipment, filter),
            like(exercises.bodyPart, filter),
          ),
        )
        .limit(40)
    : await db.select().from(exercises).limit(40);

  return c.json({ exercises: rows.map(toExercise) });
});

export { toExercise };
export default route;
