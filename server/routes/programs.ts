import { Hono } from 'hono';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  programs,
  scheduledWorkouts,
  workoutExercises,
  exercises,
  coachClientRelationships,
  auditLogs,
} from '../db/schema';
import { requireAuth, requireRole, type AuthedUser } from '../auth/middleware';
import { validationErrorResponse } from '../lib/validation';
import type { Env } from '../types';

const programsRoute = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

programsRoute.use('*', requireAuth, requireRole('coach', 'admin'));

async function assertActiveRelationship(db: ReturnType<typeof getDb>, coachId: string, clientId: string) {
  const [rel] = await db
    .select({ id: coachClientRelationships.id })
    .from(coachClientRelationships)
    .where(
      and(
        eq(coachClientRelationships.coachId, coachId),
        eq(coachClientRelationships.clientId, clientId),
        eq(coachClientRelationships.status, 'active'),
      ),
    )
    .limit(1);
  return Boolean(rel);
}

const createProgramSchema = z.object({
  clientId: z.string().min(1),
  name: z.string().trim().min(1).max(255),
});

programsRoute.post('/', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createProgramSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(c, parsed.error);

  const db = getDb(c.env);
  const coachId = c.get('user').id;

  if (!(await assertActiveRelationship(db, coachId, parsed.data.clientId))) {
    return c.json({ error: 'That client is not on your active list.' }, 403);
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await db.insert(programs).values({
    id,
    coachId,
    clientId: parsed.data.clientId,
    name: parsed.data.name,
    createdAt: now,
    updatedAt: now,
  });

  return c.json({ program: { id, clientId: parsed.data.clientId, name: parsed.data.name } }, 201);
});

programsRoute.get('/', async (c) => {
  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const clientId = c.req.query('clientId');

  const rows = await db
    .select()
    .from(programs)
    .where(
      clientId
        ? and(eq(programs.coachId, coachId), eq(programs.clientId, clientId))
        : eq(programs.coachId, coachId),
    );

  return c.json({ programs: rows });
});

const exercisePrescriptionSchema = z.object({
  exerciseId: z.string().min(1),
  orderIndex: z.number().int().min(0),
  groupId: z.string().max(64).optional(),
  groupType: z.enum(['superset', 'circuit']).optional(),
  groupRounds: z.number().int().min(1).max(20).optional(),
  targetSets: z.number().int().min(1).max(50).optional(),
  targetReps: z.number().int().min(1).max(1000).optional(),
  targetWeight: z.number().int().min(0).max(2000).optional(),
  targetDurationSeconds: z.number().int().min(1).max(36000).optional(),
  targetDistanceMeters: z.number().int().min(1).max(1000000).optional(),
  restSeconds: z.number().int().min(0).max(3600).optional(),
  coachInstructions: z.string().max(2000).optional(),
});

const scheduleWorkoutSchema = z.object({
  title: z.string().trim().min(1).max(255),
  notes: z.string().max(2000).optional(),
  scheduledAt: z.string().datetime({ message: 'scheduledAt must be an ISO 8601 UTC datetime.' }),
  exercises: z.array(exercisePrescriptionSchema).min(1).max(50),
});

programsRoute.post('/:programId/workouts', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = scheduleWorkoutSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(c, parsed.error);

  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const programId = c.req.param('programId');

  const [program] = await db.select().from(programs).where(eq(programs.id, programId)).limit(1);
  if (!program || program.coachId !== coachId) {
    return c.json({ error: 'Program not found.' }, 404);
  }

  // Every referenced exercise must actually exist — never let a client hit
  // a workout that silently references nothing.
  const exerciseIds = [...new Set(parsed.data.exercises.map((e) => e.exerciseId))];
  const existingExercises = await db.select({ id: exercises.id }).from(exercises);
  const existingIds = new Set(existingExercises.map((e) => e.id));
  const missing = exerciseIds.filter((id) => !existingIds.has(id));
  if (missing.length > 0) {
    return c.json({ error: `Unknown exercise id(s): ${missing.join(', ')}` }, 400);
  }

  const now = new Date().toISOString();
  const workoutId = crypto.randomUUID();

  await db.insert(scheduledWorkouts).values({
    id: workoutId,
    programId,
    clientId: program.clientId,
    title: parsed.data.title,
    notes: parsed.data.notes ?? null,
    scheduledAt: parsed.data.scheduledAt,
    status: 'scheduled',
    createdAt: now,
  });

  for (const ex of parsed.data.exercises) {
    await db.insert(workoutExercises).values({
      id: crypto.randomUUID(),
      scheduledWorkoutId: workoutId,
      exerciseId: ex.exerciseId,
      orderIndex: ex.orderIndex,
      groupId: ex.groupId ?? null,
      groupType: ex.groupType ?? null,
      groupRounds: ex.groupRounds ?? null,
      targetSets: ex.targetSets ?? null,
      targetReps: ex.targetReps ?? null,
      targetWeight: ex.targetWeight ?? null,
      targetDurationSeconds: ex.targetDurationSeconds ?? null,
      targetDistanceMeters: ex.targetDistanceMeters ?? null,
      restSeconds: ex.restSeconds ?? null,
      coachInstructions: ex.coachInstructions ?? null,
    });
  }

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorUserId: coachId,
    action: 'coach.workout_assigned',
    targetType: 'scheduled_workout',
    targetId: workoutId,
    metadata: JSON.stringify({ clientId: program.clientId, programId }),
    createdAt: now,
  });

  return c.json({ workout: { id: workoutId } }, 201);
});

export default programsRoute;
