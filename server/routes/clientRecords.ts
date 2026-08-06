import { Hono } from 'hono';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  clientActivityEvents,
  coachClientRelationships,
  nutritionLogs,
} from '../db/schema';
import { requireAuth, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

const route = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

route.use('*', requireAuth);

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

async function canAccessClient(
  db: ReturnType<typeof getDb>,
  user: AuthedUser,
  clientId: string,
) {
  if (user.role === 'admin' || user.id === clientId) return true;
  if (user.role !== 'coach') return false;

  const [relationship] = await db
    .select({ id: coachClientRelationships.id })
    .from(coachClientRelationships)
    .where(
      and(
        eq(coachClientRelationships.coachId, user.id),
        eq(coachClientRelationships.clientId, clientId),
        eq(coachClientRelationships.status, 'active'),
      ),
    )
    .limit(1);
  return Boolean(relationship);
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
  const db = getDb(c.env);
  const user = c.get('user');
  const requestedClientId = c.req.query('clientId') || user.id;

  if (!(await canAccessClient(db, user, requestedClientId))) {
    return c.json({ error: 'You do not have access to this client history.' }, 403);
  }

  const rows = await db
    .select()
    .from(clientActivityEvents)
    .where(eq(clientActivityEvents.clientId, requestedClientId))
    .orderBy(desc(clientActivityEvents.occurredAt))
    .limit(100);

  return c.json({
    events: rows.map((row) => ({
      id: row.id,
      clientId: row.clientId,
      coachId: row.coachId,
      eventType: row.eventType,
      sourceId: row.sourceId,
      metadata: parseJson(row.metadata, {}),
      occurredAt: row.occurredAt,
    })),
  });
});

route.get('/nutrition', async (c) => {
  const db = getDb(c.env);
  const user = c.get('user');
  const requestedClientId = c.req.query('clientId') || user.id;

  if (!(await canAccessClient(db, user, requestedClientId))) {
    return c.json({ error: 'You do not have access to this nutrition history.' }, 403);
  }

  const rows = await db
    .select()
    .from(nutritionLogs)
    .where(eq(nutritionLogs.clientId, requestedClientId))
    .orderBy(desc(nutritionLogs.loggedForDate), desc(nutritionLogs.createdAt))
    .limit(100);

  return c.json({
    logs: rows.map((row) => ({
      id: row.id,
      clientId: row.clientId,
      loggedForDate: row.loggedForDate,
      source: row.source,
      mealName: row.mealName,
      calories: row.calories,
      proteinGrams: row.proteinGrams,
      carbGrams: row.carbGrams,
      fatGrams: row.fatGrams,
      confidence: row.confidence,
      rawEstimate: row.rawEstimate ? parseJson(row.rawEstimate, {}) : null,
      createdAt: row.createdAt,
    })),
  });
});

route.post('/nutrition', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = nutritionSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);

  const db = getDb(c.env);
  const user = c.get('user');
  const clientId = parsed.data.clientId || user.id;

  if (!(await canAccessClient(db, user, clientId))) {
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

  await db.insert(nutritionLogs).values({
    id,
    clientId,
    loggedForDate: parsed.data.loggedForDate,
    source,
    mealName: parsed.data.mealName,
    calories: parsed.data.calories,
    proteinGrams: parsed.data.proteinGrams,
    carbGrams: parsed.data.carbGrams,
    fatGrams: parsed.data.fatGrams,
    confidence: parsed.data.confidence ?? null,
    rawEstimate: parsed.data.rawEstimate ? JSON.stringify(parsed.data.rawEstimate) : null,
    createdAt: now,
  });

  await db.insert(clientActivityEvents).values({
    id: crypto.randomUUID(),
    clientId,
    coachId: user.role === 'coach' ? user.id : null,
    eventType: 'nutrition_logged',
    sourceId: id,
    metadata: JSON.stringify({
      mealName: parsed.data.mealName,
      calories: parsed.data.calories,
      source,
    }),
    occurredAt: now,
  });

  return c.json({ log: { id } }, 201);
});

export default route;
