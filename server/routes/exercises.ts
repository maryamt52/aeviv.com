import { Hono } from 'hono';
import { supabaseService, parseJsonValue, type ExerciseRow } from '../db/supabase';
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

export function toExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    provider: row.provider,
    providerExerciseId: row.provider_exercise_id,
    name: row.name,
    bodyPart: row.body_part,
    targetMuscle: row.target_muscle,
    equipment: row.equipment,
    difficulty: row.difficulty,
    instructions: parseJsonValue<string[]>(row.instructions, []),
    mediaType: row.media_type,
    mediaUrl: row.media_url,
    thumbnailUrl: row.thumbnail_url,
    attribution: row.attribution,
  };
}

route.get('/', async (c) => {
  const db = supabaseService(c.env);
  const query = c.req.query('q')?.trim();
  let request = db.from('exercises').select('*').limit(40);

  if (query) {
    const escaped = query.replaceAll('%', '\\%').replaceAll('_', '\\_');
    request = request.or(
      `name.ilike.%${escaped}%,target_muscle.ilike.%${escaped}%,equipment.ilike.%${escaped}%,body_part.ilike.%${escaped}%`,
    );
  }

  const { data, error } = await request.returns<ExerciseRow[]>();
  if (error) return c.json({ error: 'Unable to load exercises.' }, 500);
  return c.json({ exercises: (data ?? []).map(toExercise) });
});

export default route;
