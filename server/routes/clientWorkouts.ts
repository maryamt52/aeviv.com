import { Hono } from 'hono';
import { z } from 'zod';
import { eq, and, gte, lte, lt, desc, ne } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  scheduledWorkouts,
  workoutExercises,
  exercises,
  exerciseSetLogs,
  programs,
  auditLogs,
} from '../db/schema';
import { requireAuth, type AuthedUser } from '../auth/middleware';
import { validationErrorResponse } from '../lib/validation';
import { suggestNextTarget } from '../workouts/progression';
import type { Env } from '../types';

const clientWorkoutsRoute = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

clientWorkoutsRoute.use('*', requireAuth);

/** True if the current user is either the workout's own client, or the coach who owns its program. */
async function canAccessWorkout(
  db: ReturnType<typeof getDb>,
  workout: { clientId: string; programId: string },
  user: AuthedUser,
) {
  if (workout.clientId === user.id) return true;
  if (user.role === 'admin') return true;
  const [program] = await db
    .select({ coachId: programs.coachId })
    .from(programs)
    .where(eq(programs.id, workout.programId))
    .limit(1);
  return program?.coachId === user.id;
}

const rangeSchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
});

// Calendar feed: scheduled workouts for the current client in a date range.
// Works for daily/weekly/monthly views alike — the frontend picks the range.
clientWorkoutsRoute.get('/schedule', async (c) => {
  const user = c.get('user');
  if (user.role !== 'client') return c.json({ error: 'Only clients have a personal schedule.' }, 403);

  const parsed = rangeSchema.safeParse({ from: c.req.query('from'), to: c.req.query('to') });
  if (!parsed.success) return c.json({ error: 'from and to must be ISO 8601 datetimes.' }, 400);

  const db = getDb(c.env);
  const rows = await db
    .select()
    .from(scheduledWorkouts)
    .where(
      and(
        eq(scheduledWorkouts.clientId, user.id),
        gte(scheduledWorkouts.scheduledAt, parsed.data.from),
        lte(scheduledWorkouts.scheduledAt, parsed.data.to),
      ),
    )
    .orderBy(scheduledWorkouts.scheduledAt);

  return c.json({ workouts: rows });
});

clientWorkoutsRoute.get('/workouts/history', async (c) => {
  const user = c.get('user');
  if (user.role !== 'client') return c.json({ error: 'Only clients have workout history.' }, 403);

  const db = getDb(c.env);
  const rows = await db
    .select()
    .from(scheduledWorkouts)
    .where(and(eq(scheduledWorkouts.clientId, user.id), eq(scheduledWorkouts.status, 'completed')))
    .orderBy(desc(scheduledWorkouts.completedAt))
    .limit(100);

  return c.json({ workouts: rows });
});

clientWorkoutsRoute.get('/workouts/:id', async (c) => {
  const db = getDb(c.env);
  const user = c.get('user');
  const workoutId = c.req.param('id');

  const [workout] = await db.select().from(scheduledWorkouts).where(eq(scheduledWorkouts.id, workoutId)).limit(1);
  if (!workout) return c.json({ error: 'Workout not found.' }, 404);
  if (!(await canAccessWorkout(db, workout, user))) return c.json({ error: 'Forbidden.' }, 403);

  const items = await db
    .select({
      id: workoutExercises.id,
      exerciseId: workoutExercises.exerciseId,
      orderIndex: workoutExercises.orderIndex,
      groupId: workoutExercises.groupId,
      groupType: workoutExercises.groupType,
      groupRounds: workoutExercises.groupRounds,
      targetSets: workoutExercises.targetSets,
      targetReps: workoutExercises.targetReps,
      targetWeight: workoutExercises.targetWeight,
      targetDurationSeconds: workoutExercises.targetDurationSeconds,
      targetDistanceMeters: workoutExercises.targetDistanceMeters,
      restSeconds: workoutExercises.restSeconds,
      coachInstructions: workoutExercises.coachInstructions,
      exerciseName: exercises.name,
      exerciseInstructions: exercises.instructions,
      exerciseVideoUrl: exercises.videoUrl,
      exerciseSyncStatus: exercises.syncStatus,
    })
    .from(workoutExercises)
    .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
    .where(eq(workoutExercises.scheduledWorkoutId, workoutId))
    .orderBy(workoutExercises.orderIndex);

  // For each exercise, the client's most recent logged set from a DIFFERENT,
  // earlier workout — "previous performance" per exercise.
  const withHistory = await Promise.all(
    items.map(async (item) => {
      const [previous] = await db
        .select({
          reps: exerciseSetLogs.reps,
          weight: exerciseSetLogs.weight,
          durationSeconds: exerciseSetLogs.durationSeconds,
          distanceMeters: exerciseSetLogs.distanceMeters,
          loggedAt: exerciseSetLogs.loggedAt,
        })
        .from(exerciseSetLogs)
        .innerJoin(workoutExercises, eq(exerciseSetLogs.workoutExerciseId, workoutExercises.id))
        .where(
          and(
            eq(workoutExercises.exerciseId, item.exerciseId),
            eq(exerciseSetLogs.clientId, workout.clientId),
            ne(workoutExercises.scheduledWorkoutId, workoutId),
            lt(exerciseSetLogs.loggedAt, workout.scheduledAt),
          ),
        )
        .orderBy(desc(exerciseSetLogs.loggedAt))
        .limit(1);

      const sets = await db
        .select()
        .from(exerciseSetLogs)
        .where(eq(exerciseSetLogs.workoutExerciseId, item.id))
        .orderBy(exerciseSetLogs.setNumber);

      const suggestedNext = suggestNextTarget(previous ?? null, {
        targetReps: item.targetReps,
        targetWeight: item.targetWeight,
        targetDurationSeconds: item.targetDurationSeconds,
      });

      return { ...item, previousPerformance: previous ?? null, suggestedNext, loggedSets: sets };
    }),
  );

  return c.json({
    workout,
    exercises: withHistory,
  });
});

clientWorkoutsRoute.post('/workouts/:id/complete', async (c) => {
  const db = getDb(c.env);
  const user = c.get('user');
  const workoutId = c.req.param('id');

  const [workout] = await db.select().from(scheduledWorkouts).where(eq(scheduledWorkouts.id, workoutId)).limit(1);
  if (!workout) return c.json({ error: 'Workout not found.' }, 404);
  if (workout.clientId !== user.id) return c.json({ error: 'Forbidden.' }, 403);

  const now = new Date().toISOString();
  await db
    .update(scheduledWorkouts)
    .set({ status: 'completed', completedAt: now })
    .where(eq(scheduledWorkouts.id, workoutId));

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorUserId: user.id,
    action: 'client.workout_completed',
    targetType: 'scheduled_workout',
    targetId: workoutId,
    metadata: null,
    createdAt: now,
  });

  return c.json({ ok: true });
});

const logSetSchema = z.object({
  setNumber: z.number().int().min(1).max(50),
  reps: z.number().int().min(0).max(1000).optional(),
  weight: z.number().int().min(0).max(2000).optional(),
  durationSeconds: z.number().int().min(0).max(36000).optional(),
  distanceMeters: z.number().int().min(0).max(1000000).optional(),
  rpe: z.number().int().min(1).max(10).optional(),
  restSeconds: z.number().int().min(0).max(3600).optional(),
  notes: z.string().max(1000).optional(),
  completed: z.boolean(),
});

clientWorkoutsRoute.post('/workout-exercises/:workoutExerciseId/sets', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = logSetSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(c, parsed.error);

  const db = getDb(c.env);
  const user = c.get('user');
  const workoutExerciseId = c.req.param('workoutExerciseId');

  const [we] = await db
    .select({
      id: workoutExercises.id,
      scheduledWorkoutId: workoutExercises.scheduledWorkoutId,
      clientId: scheduledWorkouts.clientId,
    })
    .from(workoutExercises)
    .innerJoin(scheduledWorkouts, eq(workoutExercises.scheduledWorkoutId, scheduledWorkouts.id))
    .where(eq(workoutExercises.id, workoutExerciseId))
    .limit(1);

  if (!we) return c.json({ error: 'Not found.' }, 404);
  // The one check that matters most here: a client can only ever write set
  // logs against their own workout, never another client's.
  if (we.clientId !== user.id) return c.json({ error: 'Forbidden.' }, 403);

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await db.insert(exerciseSetLogs).values({
    id,
    workoutExerciseId,
    clientId: user.id,
    setNumber: parsed.data.setNumber,
    reps: parsed.data.reps ?? null,
    weight: parsed.data.weight ?? null,
    durationSeconds: parsed.data.durationSeconds ?? null,
    distanceMeters: parsed.data.distanceMeters ?? null,
    rpe: parsed.data.rpe ?? null,
    restSeconds: parsed.data.restSeconds ?? null,
    notes: parsed.data.notes ?? null,
    completed: parsed.data.completed,
    loggedAt: now,
  });

  return c.json({ id }, 201);
});

export default clientWorkoutsRoute;
