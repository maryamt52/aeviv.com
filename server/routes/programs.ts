import { Hono } from 'hono';
import { z } from 'zod';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  auditLogs,
  clientActivityEvents,
  coachClientRelationships,
  exercises,
  programDays,
  programExercises,
  programs,
  workoutCompletions,
} from '../db/schema';
import { requireAuth, requireRole, type AuthedUser } from '../auth/middleware';
import { toExercise, type Exercise } from './exercises';
import type { Env } from '../types';

const route = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

const createProgramSchema = z.object({
  title: z.string().trim().min(2).max(120),
  goal: z.string().trim().min(2).max(300),
  goalCategory: z.enum(['fat_loss', 'maintenance', 'muscle_gain']).optional(),
  clientId: z.string().trim().optional().nullable(),
  exerciseIds: z.array(z.string().trim().min(1)).min(1).max(12),
});

const completionSchema = z.object({
  programExerciseId: z.string().trim().min(1),
});

interface ProgramExerciseView {
  id: string;
  sets: number;
  reps: string;
  rir: number | null;
  restSeconds: number | null;
  notes: string | null;
  exercise: Exercise;
  completedToday?: boolean;
}

interface ProgramView {
  id: string;
  title: string;
  goal: string;
  goalCategory: 'fat_loss' | 'maintenance' | 'muscle_gain' | null;
  status: 'draft' | 'assigned' | 'archived';
  clientId: string | null;
  createdAt: string;
  days: Array<{
    id: string;
    dayNumber: number;
    title: string;
    exercises: ProgramExerciseView[];
  }>;
}

route.use('*', requireAuth);

async function assertCoachOwnsClient(
  db: ReturnType<typeof getDb>,
  coachId: string,
  clientId: string | null | undefined,
) {
  if (!clientId) return true;
  const [relationship] = await db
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
  return Boolean(relationship);
}

async function hydratePrograms(
  db: ReturnType<typeof getDb>,
  programRows: Array<typeof programs.$inferSelect>,
): Promise<ProgramView[]> {
  const result: ProgramView[] = [];

  for (const program of programRows) {
    const days = await db
      .select()
      .from(programDays)
      .where(eq(programDays.programId, program.id));

    const dayViews = [];
    for (const day of days) {
      const exerciseRows = await db
        .select({
          programExercise: programExercises,
          exercise: exercises,
        })
        .from(programExercises)
        .innerJoin(exercises, eq(programExercises.exerciseId, exercises.id))
        .where(eq(programExercises.programDayId, day.id));

      dayViews.push({
        id: day.id,
        dayNumber: day.dayNumber,
        title: day.title,
        exercises: exerciseRows.map((row) => ({
          id: row.programExercise.id,
          sets: row.programExercise.sets,
          reps: row.programExercise.reps,
          rir: row.programExercise.rir,
          restSeconds: row.programExercise.restSeconds,
          notes: row.programExercise.notes,
          exercise: toExercise(row.exercise),
        })),
      });
    }

    result.push({
      id: program.id,
      title: program.title,
      goal: program.goal,
      goalCategory: program.goalCategory,
      status: program.status,
      clientId: program.clientId,
      createdAt: program.createdAt,
      days: dayViews,
    });
  }

  return result;
}

route.get('/', requireRole('coach', 'admin'), async (c) => {
  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const rows = await db
    .select()
    .from(programs)
    .where(eq(programs.coachId, coachId))
    .orderBy(desc(programs.createdAt))
    .limit(20);

  return c.json({ programs: await hydratePrograms(db, rows) });
});

route.post('/', requireRole('coach', 'admin'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createProgramSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);

  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const input = parsed.data;
  const clientId = input.clientId || null;

  if (!(await assertCoachOwnsClient(db, coachId, clientId))) {
    return c.json({ error: 'Client is not attached to this coach.' }, 403);
  }

  const selectedExercises = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(inArray(exercises.id, input.exerciseIds));

  if (selectedExercises.length !== new Set(input.exerciseIds).size) {
    return c.json({ error: 'One or more exercises were not found.' }, 404);
  }

  const now = new Date().toISOString();
  const programId = crypto.randomUUID();
  const dayId = crypto.randomUUID();
  const status = clientId ? 'assigned' : 'draft';

  await db.insert(programs).values({
    id: programId,
    coachId,
    clientId,
    title: input.title,
    goal: input.goal,
    goalCategory: input.goalCategory ?? null,
    status,
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(programDays).values({
    id: dayId,
    programId,
    dayNumber: 1,
    title: 'Day 1 · Coach review draft',
    createdAt: now,
  });

  await db.insert(programExercises).values(
    input.exerciseIds.map((exerciseId, index) => ({
      id: crypto.randomUUID(),
      programDayId: dayId,
      exerciseId,
      position: index + 1,
      sets: index === 0 ? 3 : 2,
      reps: index === 0 ? '8-10' : '10-12',
      rir: 2,
      restSeconds: index === 0 ? 90 : 60,
      notes: 'Coach review required before delivery.',
      createdAt: now,
    })),
  );

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorUserId: coachId,
    action: 'program.created',
    targetType: 'program',
    targetId: programId,
    metadata: JSON.stringify({
      status,
      exerciseCount: input.exerciseIds.length,
      clientId,
      goalCategory: input.goalCategory ?? null,
    }),
    createdAt: now,
  });
  if (clientId) {
    await db.insert(clientActivityEvents).values({
      id: crypto.randomUUID(),
      clientId,
      coachId,
      eventType: 'program_assigned',
      sourceId: programId,
      metadata: JSON.stringify({
        title: input.title,
        goalCategory: input.goalCategory ?? null,
        exerciseCount: input.exerciseIds.length,
      }),
      occurredAt: now,
    });
  }

  const [created] = await db.select().from(programs).where(eq(programs.id, programId)).limit(1);
  const [program] = await hydratePrograms(db, [created]);
  return c.json({ program }, 201);
});

route.get('/client/today', requireRole('client'), async (c) => {
  const db = getDb(c.env);
  const clientId = c.get('user').id;
  const rows = await db
    .select()
    .from(programs)
    .where(and(eq(programs.clientId, clientId), eq(programs.status, 'assigned')))
    .orderBy(desc(programs.createdAt))
    .limit(1);

  const [program] = await hydratePrograms(db, rows);
  if (program) {
    const today = new Date().toISOString().slice(0, 10);
    const completions = await db
      .select({ programExerciseId: workoutCompletions.programExerciseId })
      .from(workoutCompletions)
      .where(
        and(
          eq(workoutCompletions.clientId, clientId),
          eq(workoutCompletions.completedForDate, today),
        ),
      );
    const completedIds = new Set(completions.map((completion) => completion.programExerciseId));
    program.days = program.days.map((day) => ({
      ...day,
      exercises: day.exercises.map((item) => ({
        ...item,
        completedToday: completedIds.has(item.id),
      })),
    }));
  }
  return c.json({ program: program ?? null });
});

route.post('/client/completions', requireRole('client'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = completionSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.' }, 400);

  const db = getDb(c.env);
  const clientId = c.get('user').id;
  const [row] = await db
    .select({ programExerciseId: programExercises.id })
    .from(programExercises)
    .innerJoin(programDays, eq(programExercises.programDayId, programDays.id))
    .innerJoin(programs, eq(programDays.programId, programs.id))
    .where(
      and(
        eq(programExercises.id, parsed.data.programExerciseId),
        eq(programs.clientId, clientId),
        eq(programs.status, 'assigned'),
      ),
    )
    .limit(1);

  if (!row) return c.json({ error: 'Exercise is not assigned to this client.' }, 404);

  const now = new Date();
  const completedForDate = now.toISOString().slice(0, 10);
  const [existingCompletion] = await db
    .select({ id: workoutCompletions.id })
    .from(workoutCompletions)
    .where(
      and(
        eq(workoutCompletions.programExerciseId, row.programExerciseId),
        eq(workoutCompletions.clientId, clientId),
        eq(workoutCompletions.completedForDate, completedForDate),
      ),
    )
    .limit(1);

  if (existingCompletion) {
    return c.json({ ok: true, completedForDate, alreadyCompleted: true });
  }

  await db
    .insert(workoutCompletions)
    .values({
      id: crypto.randomUUID(),
      programExerciseId: row.programExerciseId,
      clientId,
      completedForDate,
      completedAt: now.toISOString(),
    })
    .onConflictDoNothing();
  await db.insert(clientActivityEvents).values({
    id: crypto.randomUUID(),
    clientId,
    coachId: null,
    eventType: 'exercise_completed',
    sourceId: row.programExerciseId,
    metadata: JSON.stringify({ completedForDate }),
    occurredAt: now.toISOString(),
  });

  return c.json({ ok: true, completedForDate }, 201);
});

export default route;
