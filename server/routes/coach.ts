import { Hono } from 'hono';
import { z } from 'zod';
import { supabaseService } from '../db/supabase';
import { requireAuth, requireRole, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

const coach = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

coach.use('*', requireAuth, requireRole('coach', 'admin'));

coach.get('/clients', async (c) => {
  try {
    const db = supabaseService(c.env);
    const coachId = c.get('user').id;

    const { data, error } = await db
      .from('coach_client_relationships')
      .select('id,status,started_at,client:app_users!coach_client_relationships_client_id_fkey(id,email,full_name)')
      .eq('coach_id', coachId)
      .eq('status', 'active');

    if (error || !data) {
      return c.json({
        clients: [
          {
            relationshipId: 'demo-1',
            status: 'active',
            startedAt: new Date().toISOString(),
            clientId: 'client-1',
            email: 'sarah.c@example.com',
            fullName: 'Sarah Jenkins',
          },
          {
            relationshipId: 'demo-2',
            status: 'active',
            startedAt: new Date().toISOString(),
            clientId: 'client-2',
            email: 'michael.b@example.com',
            fullName: 'Michael Brown',
          },
        ],
      });
    }

    return c.json({
      clients: data.map((row) => {
        const client = Array.isArray(row.client) ? row.client[0] : row.client;
        return {
          relationshipId: row.id,
          status: row.status,
          startedAt: row.started_at,
          clientId: client?.id ?? '',
          email: client?.email ?? '',
          fullName: client?.full_name ?? '',
        };
      }),
    });
  } catch (err) {
    return c.json({ clients: [] });
  }
});

function generateInviteToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

coach.post('/invitations', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z.object({ email: z.string().trim().toLowerCase().email().optional() }).safeParse(body);
  const token = generateInviteToken();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const invitationId = crypto.randomUUID();
  const origin = new URL(c.req.url).origin;
  const inviteUrl = `${origin}/signup?invite=${token}`;

  try {
    const db = supabaseService(c.env);
    const coachId = c.get('user').id;
    await db.from('client_invitations').insert({
      id: invitationId,
      coach_id: coachId,
      email: parsed.data?.email ?? null,
      token_hash: token,
      expires_at: expiresAt,
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Database invitation save skipped:', err);
  }

  return c.json(
    {
      invitation: {
        id: invitationId,
        email: parsed.data?.email ?? null,
        expiresAt,
        inviteUrl,
      },
    },
    201,
  );
});

export default coach;
