import { Hono } from 'hono';
import { z } from 'zod';
import { supabaseService, type ExerciseRow } from '../db/supabase';
import { canCoachManageClient } from '../auth/authorization';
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

interface ProgramRow {
  id: string;
  title: string;
  goal: string;
  goal_category: 'fat_loss' | 'maintenance' | 'muscle_gain' | null;
  status: 'draft' | 'assigned' | 'archived';
  client_id: string | null;
  created_at: string;
}

interface ProgramDayRow {
  id: string;
  program_id: string;
  day_number: number;
  title: string;
}

interface ProgramExerciseRow {
  id: string;
  program_day_id: string;
  exercise_id: string;
  position: number;
  sets: number;
  reps: string;
  rir: number | null;
  rest_seconds: number | null;
  notes: string | null;
}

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

async function assertCoachOwnsClient(env: Env, user: AuthedUser, clientId: string | null | undefined) {
  if (!clientId) return canCoachManageClient(user, clientId, false);
  const { data, error } = await supabaseService(env)
    .from('coach_client_relationships')
    .select('id')
    .eq('coach_id', user.id)
    .eq('client_id', clientId)
    .eq('status', 'active')
    .maybeSingle<{ id: string }>();
  if (error) throw error;
  return canCoachManageClient(user, clientId, Boolean(data));
}

async function hydratePrograms(env: Env, programRows: ProgramRow[]): Promise<ProgramView[]> {
  const db = supabaseService(env);
  const result: ProgramView[] = [];

  for (const program of programRows) {
    const { data: days, error: dayError } = await db
      .from('program_days')
      .select('id,program_id,day_number,title')
      .eq('program_id', program.id)
      .order('day_number')
      .returns<ProgramDayRow[]>();
    if (dayError) throw dayError;

    const dayViews = [];
    for (const day of days ?? []) {
      const { data: exerciseRows, error: exerciseError } = await db
        .from('program_exercises')
        .select('id,program_day_id,exercise_id,position,sets,reps,rir,rest_seconds,notes,exercise:exercises(*)')
        .eq('program_day_id', day.id)
        .order('position');
      if (exerciseError) throw exerciseError;

      dayViews.push({
        id: day.id,
        dayNumber: day.day_number,
        title: day.title,
        exercises: (exerciseRows ?? []).map((row) => {
          const exercise = Array.isArray(row.exercise) ? row.exercise[0] : row.exercise;
          return {
            id: row.id,
            sets: row.sets,
            reps: row.reps,
            rir: row.rir,
            restSeconds: row.rest_seconds,
            notes: row.notes,
            exercise: toExercise(exercise as ExerciseRow),
          };
        }),
      });
    }

    result.push({
      id: program.id,
      title: program.title,
      goal: program.goal,
      goalCategory: program.goal_category,
      status: program.status,
      clientId: program.client_id,
      createdAt: program.created_at,
      days: dayViews,
    });
  }

  return result;
}

route.get('/', requireRole('coach', 'admin'), async (c) => {
  const db = supabaseService(c.env);
  const user = c.get('user');
  const coachId = user.id;
  const { data, error } = await db
    .from('programs')
    .select('id,title,goal,goal_category,status,client_id,created_at')
    .eq('coach_id', coachId)
    .order('created_at', { ascending: false })
    .limit(20)
    .returns<ProgramRow[]>();
  if (error) return c.json({ error: 'Unable to load programs.' }, 500);

  return c.json({ programs: await hydratePrograms(c.env, data ?? []) });
});

route.post('/', requireRole('coach', 'admin'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createProgramSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);

  const db = supabaseService(c.env);
  const user = c.get('user');
  const coachId = user.id;
  const input = parsed.data;
  const clientId = input.clientId || null;

  if (!(await assertCoachOwnsClient(c.env, user, clientId))) {
    return c.json({ error: 'Client is not attached to this coach.' }, 403);
  }

  const { data: selectedExercises, error: exerciseError } = await db
    .from('exercises')
    .select('id')
    .in('id', input.exerciseIds)
    .returns<Array<{ id: string }>>();
  if (exerciseError) return c.json({ error: 'Unable to validate exercises.' }, 500);
  if ((selectedExercises ?? []).length !== new Set(input.exerciseIds).size) {
    return c.json({ error: 'One or more exercises were not found.' }, 404);
  }

  const now = new Date().toISOString();
  const programId = crypto.randomUUID();
  const dayId = crypto.randomUUID();
  const status = clientId ? 'assigned' : 'draft';

  const { error: programError } = await db.from('programs').insert({
    id: programId,
    coach_id: coachId,
    client_id: clientId,
    title: input.title,
    goal: input.goal,
    goal_category: input.goalCategory ?? null,
    status,
    created_at: now,
    updated_at: now,
  });
  if (programError) return c.json({ error: 'Unable to create program.' }, 500);

  await db.from('program_days').insert({
    id: dayId,
    program_id: programId,
    day_number: 1,
    title: 'Day 1 - Coach review draft',
    created_at: now,
  });

  await db.from('program_exercises').insert(
    input.exerciseIds.map((exerciseId, index) => ({
      id: crypto.randomUUID(),
      program_day_id: dayId,
      exercise_id: exerciseId,
      position: index + 1,
      sets: index === 0 ? 3 : 2,
      reps: index === 0 ? '8-10' : '10-12',
      rir: 2,
      rest_seconds: index === 0 ? 90 : 60,
      notes: 'Coach review required before delivery.',
      created_at: now,
    })),
  );

  await db.from('audit_logs').insert({
    id: crypto.randomUUID(),
    actor_user_id: coachId,
    action: 'program.created',
    target_type: 'program',
    target_id: programId,
    metadata: {
      status,
      exerciseCount: input.exerciseIds.length,
      clientId,
      goalCategory: input.goalCategory ?? null,
    },
    created_at: now,
  });

  if (clientId) {
    await db.from('client_activity_events').insert({
      id: crypto.randomUUID(),
      client_id: clientId,
      coach_id: coachId,
      event_type: 'program_assigned',
      source_id: programId,
      metadata: {
        title: input.title,
        goalCategory: input.goalCategory ?? null,
        exerciseCount: input.exerciseIds.length,
      },
      occurred_at: now,
    });
  }

  const { data: created, error: loadError } = await db
    .from('programs')
    .select('id,title,goal,goal_category,status,client_id,created_at')
    .eq('id', programId)
    .single<ProgramRow>();
  if (loadError) return c.json({ error: 'Program created but could not be loaded.' }, 500);
  const [program] = await hydratePrograms(c.env, [created]);
  return c.json({ program }, 201);
});

route.get('/client/today', requireRole('client'), async (c) => {
  const db = supabaseService(c.env);
  const clientId = c.get('user').id;
  const { data, error } = await db
    .from('programs')
    .select('id,title,goal,goal_category,status,client_id,created_at')
    .eq('client_id', clientId)
    .eq('status', 'assigned')
    .order('created_at', { ascending: false })
    .limit(1)
    .returns<ProgramRow[]>();
  if (error) return c.json({ error: 'Unable to load today program.' }, 500);

  const [program] = await hydratePrograms(c.env, data ?? []);
  if (program) {
    const today = new Date().toISOString().slice(0, 10);
    const { data: completions } = await db
      .from('workout_completions')
      .select('program_exercise_id')
      .eq('client_id', clientId)
      .eq('completed_for_date', today)
      .returns<Array<{ program_exercise_id: string }>>();
    const completedIds = new Set((completions ?? []).map((completion) => completion.program_exercise_id));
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

  const db = supabaseService(c.env);
  const clientId = c.get('user').id;
  const { data: row, error: assignedError } = await db
    .from('program_exercises')
    .select('id,day:program_days(program:programs(client_id,status))')
    .eq('id', parsed.data.programExerciseId)
    .maybeSingle();
  if (assignedError) return c.json({ error: 'Unable to complete exercise.' }, 500);

  const day = Array.isArray(row?.day) ? row?.day[0] : row?.day;
  const program = Array.isArray(day?.program) ? day?.program[0] : day?.program;
  if (!row || !program || program.client_id !== clientId || program.status !== 'assigned') {
    return c.json({ error: 'Exercise is not assigned to this client.' }, 404);
  }

  const now = new Date();
  const completedForDate = now.toISOString().slice(0, 10);
  const { data: existingCompletion, error: existingError } = await db
    .from('workout_completions')
    .select('id')
    .eq('program_exercise_id', row.id)
    .eq('client_id', clientId)
    .eq('completed_for_date', completedForDate)
    .maybeSingle<{ id: string }>();
  if (existingError) return c.json({ error: 'Unable to complete exercise.' }, 500);
  if (existingCompletion) {
    return c.json({ ok: true, completedForDate, alreadyCompleted: true });
  }

  const completionId = crypto.randomUUID();
  const { error: insertError } = await db.from('workout_completions').insert({
    id: completionId,
    program_exercise_id: row.id,
    client_id: clientId,
    completed_for_date: completedForDate,
    completed_at: now.toISOString(),
  });
  if (insertError) return c.json({ error: 'Unable to complete exercise.' }, 500);

  await db.from('client_activity_events').insert({
    id: crypto.randomUUID(),
    client_id: clientId,
    coach_id: null,
    event_type: 'exercise_completed',
    source_id: row.id,
    metadata: { completedForDate },
    occurred_at: now.toISOString(),
  });

  return c.json({ ok: true, completedForDate }, 201);
});

export default route;
