import { Hono } from 'hono';
import { z } from 'zod';
import { parseJsonValue, supabaseService } from '../db/supabase';
import { canAccessClientData } from '../auth/authorization';
import { requireAuth, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

const route = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

route.use('*', requireAuth);

async function canAccessClient(env: Env, user: AuthedUser, clientId: string) {
  const { data, error } = await supabaseService(env)
    .from('coach_client_relationships')
    .select('id')
    .eq('coach_id', user.id)
    .eq('client_id', clientId)
    .eq('status', 'active')
    .maybeSingle<{ id: string }>();
  if (error) throw error;
  return canAccessClientData(user, clientId, Boolean(data));
}

const nutritionSchema = z.object({
  clientId: z.string().trim().optional(),
  loggedForDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealName: z.string().trim().min(1).max(120),
  calories: z.number().int().min(0).max(10000),
  proteinGrams: z.number().int().min(0).max(1000),
  carbGrams: z.number().int().min(0).max(1000),
  fatGrams: z.number().int().min(0).max(1000),
  source: z.enum(['manual', 'meal_photo', 'coach']).optional(),
  confidence: z.number().int().min(0).max(100).optional(),
  rawEstimate: z.record(z.string(), z.unknown()).optional(),
});

route.get('/activity', async (c) => {
  const db = supabaseService(c.env);
  const user = c.get('user');
  const requestedClientId = c.req.query('clientId') || user.id;

  if (!(await canAccessClient(c.env, user, requestedClientId))) {
    return c.json({ error: 'You do not have access to this client history.' }, 403);
  }

  const { data, error } = await db
    .from('client_activity_events')
    .select('*')
    .eq('client_id', requestedClientId)
    .order('occurred_at', { ascending: false })
    .limit(100);
  if (error) return c.json({ error: 'Unable to load client history.' }, 500);

  return c.json({
    events: (data ?? []).map((row) => ({
      id: row.id,
      clientId: row.client_id,
      coachId: row.coach_id,
      eventType: row.event_type,
      sourceId: row.source_id,
      metadata: parseJsonValue(row.metadata, {}),
      occurredAt: row.occurred_at,
    })),
  });
});

route.get('/nutrition', async (c) => {
  const db = supabaseService(c.env);
  const user = c.get('user');
  const requestedClientId = c.req.query('clientId') || user.id;

  if (!(await canAccessClient(c.env, user, requestedClientId))) {
    return c.json({ error: 'You do not have access to this nutrition history.' }, 403);
  }

  const { data, error } = await db
    .from('nutrition_logs')
    .select('*')
    .eq('client_id', requestedClientId)
    .order('logged_for_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return c.json({ error: 'Unable to load nutrition history.' }, 500);

  return c.json({
    logs: (data ?? []).map((row) => ({
      id: row.id,
      clientId: row.client_id,
      loggedForDate: row.logged_for_date,
      source: row.source,
      mealName: row.meal_name,
      calories: row.calories,
      proteinGrams: row.protein_grams,
      carbGrams: row.carb_grams,
      fatGrams: row.fat_grams,
      confidence: row.confidence,
      rawEstimate: row.raw_estimate ? parseJsonValue(row.raw_estimate, {}) : null,
      createdAt: row.created_at,
    })),
  });
});

route.post('/nutrition', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = nutritionSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);

  const db = supabaseService(c.env);
  const user = c.get('user');
  const clientId = parsed.data.clientId || user.id;

  if (!(await canAccessClient(c.env, user, clientId))) {
    return c.json({ error: 'You do not have access to this client nutrition log.' }, 403);
  }
  if (user.role === 'client' && parsed.data.clientId && parsed.data.clientId !== user.id) {
    return c.json({ error: 'Clients can only log their own nutrition.' }, 403);
  }

  const now = new Date().toISOString();
  const source = user.role === 'coach' || user.role === 'admin'
    ? parsed.data.source ?? 'coach'
    : parsed.data.source ?? 'manual';
  const id = crypto.randomUUID();

  const { error } = await db.from('nutrition_logs').insert({
    id,
    client_id: clientId,
    logged_for_date: parsed.data.loggedForDate,
    source,
    meal_name: parsed.data.mealName,
    calories: parsed.data.calories,
    protein_grams: parsed.data.proteinGrams,
    carb_grams: parsed.data.carbGrams,
    fat_grams: parsed.data.fatGrams,
    confidence: parsed.data.confidence ?? null,
    raw_estimate: parsed.data.rawEstimate ?? null,
    created_at: now,
  });
  if (error) return c.json({ error: 'Unable to save nutrition log.' }, 500);

  await db.from('client_activity_events').insert({
    id: crypto.randomUUID(),
    client_id: clientId,
    coach_id: user.role === 'coach' ? user.id : null,
    event_type: 'nutrition_logged',
    source_id: id,
    metadata: {
      mealName: parsed.data.mealName,
      calories: parsed.data.calories,
      source,
    },
    occurred_at: now,
  });

  return c.json({ log: { id } }, 201);
});

export default route;
