import { Hono } from 'hono';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';
import { getDb } from '../db/client';
import { coachClientRelationships, users, roles, auditLogs, clientInvitations } from '../db/schema';
import { requireAuth, requireRole, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

const coach = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

coach.use('*', requireAuth, requireRole('coach', 'admin'));

coach.get('/clients', async (c) => {
  const db = getDb(c.env);
  const coachId = c.get('user').id;

  const rows = await db
    .select({
      relationshipId: coachClientRelationships.id,
      status: coachClientRelationships.status,
      startedAt: coachClientRelationships.startedAt,
      clientId: users.id,
      email: users.email,
      fullName: users.fullName,
    })
    .from(coachClientRelationships)
    .innerJoin(users, eq(coachClientRelationships.clientId, users.id))
    .where(
      and(eq(coachClientRelationships.coachId, coachId), eq(coachClientRelationships.status, 'active')),
    );

  return c.json({ clients: rows });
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

// Attaches an existing client account to this coach. This intentionally does
// NOT create accounts on the client's behalf — it links two accounts that
// both already opted in by registering. A proper invite-by-email flow (for
// clients who don't have an account yet) is n8n/email-integration work
// (Milestone 8) and is not faked here.
coach.post('/clients', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = attachClientSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.' }, 400);

  const db = getDb(c.env);
  const coachId = c.get('user').id;

  const [clientRow] = await db
    .select({ id: users.id, roleName: roles.name })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.email, parsed.data.clientEmail))
    .limit(1);

  if (!clientRow || clientRow.roleName !== 'client') {
    return c.json({ error: 'No client account found with that email.' }, 404);
  }

  const [existing] = await db
    .select({ id: coachClientRelationships.id })
    .from(coachClientRelationships)
    .where(
      and(
        eq(coachClientRelationships.coachId, coachId),
        eq(coachClientRelationships.clientId, clientRow.id),
        eq(coachClientRelationships.status, 'active'),
      ),
    )
    .limit(1);

  if (existing) {
    return c.json({ error: 'This client is already on your list.' }, 409);
  }

  const now = new Date().toISOString();
  const relationshipId = crypto.randomUUID();
  await db.insert(coachClientRelationships).values({
    id: relationshipId,
    coachId,
    clientId: clientRow.id,
    status: 'active',
    startedAt: now,
  });

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorUserId: coachId,
    action: 'coach.client_attached',
    targetType: 'coach_client_relationship',
    targetId: relationshipId,
    metadata: JSON.stringify({ clientId: clientRow.id }),
    createdAt: now,
  });

  return c.json({ ok: true }, 201);
});

coach.post('/invitations', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z.object({ email: z.string().trim().toLowerCase().email().optional() }).safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.' }, 400);

  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const token = generateInviteToken();
  const now = new Date().toISOString();
  const invitationId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  await db.insert(clientInvitations).values({
    id: invitationId,
    coachId,
    email: parsed.data.email ?? null,
    tokenHash: await hashToken(token),
    expiresAt,
    createdAt: now,
  });

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorUserId: coachId,
    action: 'coach.invitation_created',
    targetType: 'client_invitation',
    targetId: invitationId,
    metadata: JSON.stringify({ email: parsed.data.email ?? null }),
    createdAt: now,
  });

  const inviteUrl = `${new URL(c.req.url).origin}/signup?invite=${encodeURIComponent(token)}`;
  return c.json({ invitation: { id: invitationId, email: parsed.data.email ?? null, expiresAt, inviteUrl } }, 201);
});

export default coach;
