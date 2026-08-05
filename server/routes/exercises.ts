import { Hono } from 'hono';
import { like, eq } from 'drizzle-orm';
import { getDb } from '../db/client';
import { exercises } from '../db/schema';
import { requireAuth, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

const exercisesRoute = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

exercisesRoute.use('*', requireAuth);

function toClientShape(row: typeof exercises.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    instructions: row.instructions,
    equipment: JSON.parse(row.equipment ?? '[]') as string[],
    primaryMuscles: JSON.parse(row.primaryMuscles) as string[],
    secondaryMuscles: JSON.parse(row.secondaryMuscles ?? '[]') as string[],
    movementPattern: row.movementPattern,
    difficulty: row.difficulty,
    imageUrl: row.imageUrl,
    videoUrl: row.videoUrl,
    isSampleData: row.syncStatus === 'sample',
  };
}

// Library search/browse. Any authenticated role can read it — it's not
// per-user data.
exercisesRoute.get('/', async (c) => {
  const db = getDb(c.env);
  const q = c.req.query('q')?.trim();

  const rows = q
    ? await db.select().from(exercises).where(like(exercises.name, `%${q}%`)).limit(100)
    : await db.select().from(exercises).limit(100);

  return c.json({ exercises: rows.map(toClientShape) });
});

exercisesRoute.get('/:id', async (c) => {
  const db = getDb(c.env);
  const [row] = await db.select().from(exercises).where(eq(exercises.id, c.req.param('id'))).limit(1);
  if (!row) return c.json({ error: 'Exercise not found.' }, 404);
  return c.json({ exercise: toClientShape(row) });
});

export default exercisesRoute;
