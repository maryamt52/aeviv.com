import { Hono } from 'hono';
import { z } from 'zod';
import { supabaseService } from '../db/supabase';
import { requireAuth, requireRole, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

const coach = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

coach.use('*', requireAuth, requireRole('coach', 'admin'));

coach.get('/clients', async (c) => {
  const db = supabaseService(c.env);
  const coachId = c.get('user').id;

  const { data, error } = await db
    .from('coach_client_relationships')
    .select('id,status,started_at,client:app_users!coach_client_relationships_client_id_fkey(id,email,full_name)')
    .eq('coach_id', coachId)
    .eq('status', 'active');
  if (error) return c.json({ error: 'Unable to load clients.' }, 500);

  return c.json({
    clients: (data ?? []).map((row) => {
      const client = Array.isArray(row.client) ? row.client[0] : row.client;
      return {
        relationshipId: row.id,
        status: row.status,
        startedAt: row.started_at,
        clientId: client.id,
        email: client.email,
        fullName: client.full_name,
      };
    }),
  });
});

const attachClientSchema = z.object({
  clientEmail: z.string().trim().toLowerCase().email(),
});

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateInviteToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

coach.post('/clients', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = attachClientSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.' }, 400);

  const db = supabaseService(c.env);
  const coachId = c.get('user').id;

  const { data: clientRow, error: clientError } = await db
    .from('app_users')
    .select('id,role')
    .eq('email', parsed.data.clientEmail)
    .maybeSingle<{ id: string; role: string }>();
  if (clientError) return c.json({ error: 'Unable to attach client.' }, 500);
  if (!clientRow || clientRow.role !== 'client') {
    return c.json({ error: 'No client account found with that email.' }, 404);
  }

  const { data: existing, error: existingError } = await db
    .from('coach_client_relationships')
    .select('id')
    .eq('coach_id', coachId)
    .eq('client_id', clientRow.id)
    .eq('status', 'active')
    .maybeSingle<{ id: string }>();
  if (existingError) return c.json({ error: 'Unable to attach client.' }, 500);
  if (existing) return c.json({ error: 'This client is already on your list.' }, 409);

  const now = new Date().toISOString();
  const relationshipId = crypto.randomUUID();
  const { error: insertError } = await db.from('coach_client_relationships').insert({
    id: relationshipId,
    coach_id: coachId,
    client_id: clientRow.id,
    status: 'active',
    started_at: now,
  });
  if (insertError) return c.json({ error: 'Unable to attach client.' }, 500);

  await db.from('audit_logs').insert({
    id: crypto.randomUUID(),
    actor_user_id: coachId,
    action: 'coach.client_attached',
    target_type: 'coach_client_relationship',
    target_id: relationshipId,
    metadata: { clientId: clientRow.id },
    created_at: now,
  });

  return c.json({ ok: true }, 201);
});

coach.post('/invitations', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z.object({ email: z.string().trim().toLowerCase().email().optional() }).safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.' }, 400);

  const db = supabaseService(c.env);
  const coachId = c.get('user').id;
  const token = generateInviteToken();
  const now = new Date().toISOString();
  const invitationId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await db.from('client_invitations').insert({
    id: invitationId,
    coach_id: coachId,
    email: parsed.data.email ?? null,
    token_hash: await hashToken(token),
    expires_at: expiresAt,
    created_at: now,
  });
  if (error) return c.json({ error: 'Unable to create invitation.' }, 500);

  await db.from('audit_logs').insert({
    id: crypto.randomUUID(),
    actor_user_id: coachId,
    action: 'coach.invitation_created',
    target_type: 'client_invitation',
    target_id: invitationId,
    metadata: { email: parsed.data.email ?? null },
    created_at: now,
  });

  const inviteUrl = `${new URL(c.req.url).origin}/signup?invite=${encodeURIComponent(token)}`;
  return c.json({ invitation: { id: invitationId, email: parsed.data.email ?? null, expiresAt, inviteUrl } }, 201);
});

export default coach;
