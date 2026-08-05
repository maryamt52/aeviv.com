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
// per-user data. Muscle/equipment filters are applied in application code
// after the name search, since muscles/equipment are stored as JSON arrays
// in a text column — fine at today's library size (single digits of
// exercises), but worth revisiting with a normalized junction table if the
// library grows into the hundreds after a real provider is connected.
exercisesRoute.get('/', async (c) => {
  const db = getDb(c.env);
  const q = c.req.query('q')?.trim();
  const muscle = c.req.query('muscle')?.trim().toLowerCase();
  const equipment = c.req.query('equipment')?.trim().toLowerCase();

  const rows = q
    ? await db.select().from(exercises).where(like(exercises.name, `%${q}%`)).limit(200)
    : await db.select().from(exercises).limit(200);

  let shaped = rows.map(toClientShape);

  if (muscle) {
    shaped = shaped.filter((ex) =>
      [...ex.primaryMuscles, ...ex.secondaryMuscles].some((m) => m.toLowerCase() === muscle),
    );
  }
  if (equipment) {
    shaped = shaped.filter((ex) => ex.equipment.some((e) => e.toLowerCase() === equipment));
  }

  return c.json({ exercises: shaped });
});

exercisesRoute.get('/:id', async (c) => {
  const db = getDb(c.env);
  const [row] = await db.select().from(exercises).where(eq(exercises.id, c.req.param('id'))).limit(1);
  if (!row) return c.json({ error: 'Exercise not found.' }, 404);
  return c.json({ exercise: toClientShape(row) });
});

export default exercisesRoute;
