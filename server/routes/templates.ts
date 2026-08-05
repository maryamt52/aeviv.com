import { Hono } from 'hono';
import { z } from 'zod';
import { eq, and, inArray } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  workoutTemplates,
  templateExercises,
  exercises,
  programs,
  scheduledWorkouts,
  workoutExercises,
  coachClientRelationships,
  auditLogs,
} from '../db/schema';
import { requireAuth, requireRole, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

const templatesRoute = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

templatesRoute.use('*', requireAuth, requireRole('coach', 'admin'));

const prescriptionSchema = z.object({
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

const createTemplateSchema = z.object({
  name: z.string().trim().min(1).max(255),
  description: z.string().max(2000).optional(),
  exercises: z.array(prescriptionSchema).min(1).max(50),
});

async function assertExercisesExist(db: ReturnType<typeof getDb>, ids: string[]) {
  const unique = [...new Set(ids)];
  const rows = await db.select({ id: exercises.id }).from(exercises).where(inArray(exercises.id, unique));
  const found = new Set(rows.map((r) => r.id));
  return unique.filter((id) => !found.has(id));
}

templatesRoute.post('/', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createTemplateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);

  const db = getDb(c.env);
  const coachId = c.get('user').id;

  const missing = await assertExercisesExist(db, parsed.data.exercises.map((e) => e.exerciseId));
  if (missing.length > 0) return c.json({ error: `Unknown exercise id(s): ${missing.join(', ')}` }, 400);

  const now = new Date().toISOString();
  const templateId = crypto.randomUUID();
  await db.insert(workoutTemplates).values({
    id: templateId,
    coachId,
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    createdAt: now,
    updatedAt: now,
  });

  for (const ex of parsed.data.exercises) {
    await db.insert(templateExercises).values({
      id: crypto.randomUUID(),
      templateId,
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

  return c.json({ template: { id: templateId } }, 201);
});

templatesRoute.get('/', async (c) => {
  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const rows = await db.select().from(workoutTemplates).where(eq(workoutTemplates.coachId, coachId));
  return c.json({ templates: rows });
});

templatesRoute.get('/:id', async (c) => {
  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const templateId = c.req.param('id');

  const [template] = await db
    .select()
    .from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.coachId, coachId)))
    .limit(1);
  if (!template) return c.json({ error: 'Template not found.' }, 404);

  const items = await db
    .select({
      id: templateExercises.id,
      exerciseId: templateExercises.exerciseId,
      orderIndex: templateExercises.orderIndex,
      groupId: templateExercises.groupId,
      groupType: templateExercises.groupType,
      groupRounds: templateExercises.groupRounds,
      targetSets: templateExercises.targetSets,
      targetReps: templateExercises.targetReps,
      targetWeight: templateExercises.targetWeight,
      targetDurationSeconds: templateExercises.targetDurationSeconds,
      targetDistanceMeters: templateExercises.targetDistanceMeters,
      restSeconds: templateExercises.restSeconds,
      coachInstructions: templateExercises.coachInstructions,
      exerciseName: exercises.name,
    })
    .from(templateExercises)
    .innerJoin(exercises, eq(templateExercises.exerciseId, exercises.id))
    .where(eq(templateExercises.templateId, templateId))
    .orderBy(templateExercises.orderIndex);

  return c.json({ template, exercises: items });
});

const assignSchema = z.object({
  clientIds: z.array(z.string().min(1)).min(1).max(200),
  scheduledAt: z.string().datetime({ message: 'scheduledAt must be an ISO 8601 UTC datetime.' }),
  title: z.string().trim().min(1).max(255).optional(),
});

// Instantiates a template into a real scheduled workout for each requested
// client — this is the "assign to one or multiple clients" requirement.
// Editing the template afterward never touches workouts already created
// from it, since the prescriptions are copied, not referenced live.
templatesRoute.post('/:id/assign', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = assignSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);

  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const templateId = c.req.param('id');

  const [template] = await db
    .select()
    .from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.coachId, coachId)))
    .limit(1);
  if (!template) return c.json({ error: 'Template not found.' }, 404);

  const prescriptions = await db
    .select()
    .from(templateExercises)
    .where(eq(templateExercises.templateId, templateId))
    .orderBy(templateExercises.orderIndex);

  // Every requested client must be an active client of this coach — no
  // assigning to someone else's client just because their ID is guessable.
  const activeRelationships = await db
    .select({ clientId: coachClientRelationships.clientId })
    .from(coachClientRelationships)
    .where(
      and(
        eq(coachClientRelationships.coachId, coachId),
        eq(coachClientRelationships.status, 'active'),
        inArray(coachClientRelationships.clientId, parsed.data.clientIds),
      ),
    );
  const authorizedClientIds = new Set(activeRelationships.map((r) => r.clientId));
  const unauthorized = parsed.data.clientIds.filter((id) => !authorizedClientIds.has(id));
  if (unauthorized.length > 0) {
    return c.json({ error: 'One or more clients are not on your active list.' }, 403);
  }

  const now = new Date().toISOString();
  const createdWorkoutIds: string[] = [];

  for (const clientId of parsed.data.clientIds) {
    // Reuse an existing program for this coach+client if one exists, so we
    // don't fork program history per template assignment.
    let [program] = await db
      .select()
      .from(programs)
      .where(and(eq(programs.coachId, coachId), eq(programs.clientId, clientId)))
      .limit(1);

    if (!program) {
      const programId = crypto.randomUUID();
      await db.insert(programs).values({
        id: programId,
        coachId,
        clientId,
        name: template.name,
        createdAt: now,
        updatedAt: now,
      });
      [program] = await db.select().from(programs).where(eq(programs.id, programId)).limit(1);
    }

    const workoutId = crypto.randomUUID();
    await db.insert(scheduledWorkouts).values({
      id: workoutId,
      programId: program!.id,
      clientId,
      title: parsed.data.title ?? template.name,
      notes: template.description,
      scheduledAt: parsed.data.scheduledAt,
      status: 'scheduled',
      createdAt: now,
    });

    for (const p of prescriptions) {
      await db.insert(workoutExercises).values({
        id: crypto.randomUUID(),
        scheduledWorkoutId: workoutId,
        exerciseId: p.exerciseId,
        orderIndex: p.orderIndex,
        groupId: p.groupId,
        groupType: p.groupType,
        groupRounds: p.groupRounds,
        targetSets: p.targetSets,
        targetReps: p.targetReps,
        targetWeight: p.targetWeight,
        targetDurationSeconds: p.targetDurationSeconds,
        targetDistanceMeters: p.targetDistanceMeters,
        restSeconds: p.restSeconds,
        coachInstructions: p.coachInstructions,
      });
    }

    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorUserId: coachId,
      action: 'coach.workout_assigned_from_template',
      targetType: 'scheduled_workout',
      targetId: workoutId,
      metadata: JSON.stringify({ clientId, templateId }),
      createdAt: now,
    });

    createdWorkoutIds.push(workoutId);
  }

  return c.json({ workoutIds: createdWorkoutIds }, 201);
});

export default templatesRoute;
