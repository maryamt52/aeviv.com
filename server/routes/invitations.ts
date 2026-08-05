import { Hono } from 'hono';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';
import { getDb } from '../db/client';
import { invitations } from '../db/schema';
import { requireAuth, requireRole, type AuthedUser } from '../auth/middleware';
import { generateToken, hashToken, isExpired, INVITATION_TTL_MS } from '../auth/invitations';
import { validationErrorResponse } from '../lib/validation';
import type { Env } from '../types';

const invitationsRoute = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

const inviteEmailSchema = z.object({ email: z.string().trim().toLowerCase().email().max(255) });

async function createInvitation(
  db: ReturnType<typeof getDb>,
  email: string,
  role: 'client' | 'coach',
  invitedByUserId: string | null,
) {
  const token = generateToken();
  const now = new Date();
  await db.insert(invitations).values({
    id: crypto.randomUUID(),
    email,
    role,
    tokenHash: await hashToken(token),
    invitedByUserId,
    status: 'pending',
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + INVITATION_TTL_MS).toISOString(),
  });
  return token;
}

// Coach invites a specific person to sign up as a client. No email delivery
// yet (Milestone 8) — the coach copies the returned link and shares it
// however they currently reach their clients.
invitationsRoute.post('/coach/invitations', requireAuth, requireRole('coach', 'admin'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = inviteEmailSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(c, parsed.error);

  const db = getDb(c.env);
  const coach = c.get('user');
  const token = await createInvitation(db, parsed.data.email, 'client', coach.id);
  const inviteUrl = new URL(`/signup?invite=${token}`, c.req.url).toString();

  return c.json({ inviteUrl }, 201);
});

const coachInviteSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  code: z.string().min(1),
});

// Bootstrap path for coach-role signup: there's no admin UI yet, so
// whoever holds the COACH_INVITE_CODE secret can vouch for a new coach.
// Never exposed to the frontend as a public "become a coach" form — it's
// meant to be run once per new hire, by the business owner.
invitationsRoute.post('/auth/coach-invitations', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = coachInviteSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(c, parsed.error);

  if (parsed.data.code !== c.env.COACH_INVITE_CODE) {
    return c.json({ error: 'Invalid invite code.' }, 403);
  }

  const db = getDb(c.env);
  const token = await createInvitation(db, parsed.data.email, 'coach', null);
  const inviteUrl = new URL(`/signup?invite=${token}`, c.req.url).toString();

  return c.json({ inviteUrl }, 201);
});

// Public: the signup page calls this to resolve a token into the
// email/role it grants, without exposing anything else about it.
invitationsRoute.get('/invitations/:token', async (c) => {
  const token = c.req.param('token');
  const db = getDb(c.env);
  const tokenHash = await hashToken(token);

  const [invitation] = await db
    .select()
    .from(invitations)
    .where(and(eq(invitations.tokenHash, tokenHash), eq(invitations.status, 'pending')))
    .limit(1);

  if (!invitation || isExpired(invitation.expiresAt)) {
    return c.json({ error: 'This invitation link is invalid or has expired.' }, 410);
  }

  return c.json({ email: invitation.email, role: invitation.role });
});

export { createInvitation };
export default invitationsRoute;
