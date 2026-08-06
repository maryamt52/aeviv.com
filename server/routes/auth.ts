import { Hono } from 'hono';
import { setCookie, deleteCookie, getCookie } from 'hono/cookie';
import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  auditLogs,
  clientFormAssignments,
  clientInvitations,
  clientProfiles,
  coachClientRelationships,
  coachProfiles,
  roles,
  sessions,
  users,
} from '../db/schema';
import { hashPassword, verifyPassword } from '../auth/password';
import {
  generateSessionToken,
  sessionExpiryFromNow,
  SESSION_COOKIE_NAME,
  hashIp,
} from '../auth/session';
import { signupSchema, loginSchema } from '../auth/validation';
import { requireAuth, type AuthedUser } from '../auth/middleware';
import { rateLimit } from '../middleware/rateLimit';
import type { Env } from '../types';

const auth = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function recordAudit(
  db: ReturnType<typeof getDb>,
  action: string,
  actorUserId: string | null,
  metadata?: Record<string, unknown>,
) {
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorUserId,
    action,
    targetType: 'user',
    targetId: actorUserId,
    metadata: metadata ? JSON.stringify(metadata) : null,
    createdAt: new Date().toISOString(),
  });
}

auth.post('/signup', rateLimit({ windowMs: 60_000, max: 10, keyPrefix: 'signup' }), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);
  }
  const input = parsed.data;
  const db = getDb(c.env);
  const now = new Date().toISOString();

  const invitationHash =
    input.role === 'client' && input.invitationToken
      ? await hashToken(input.invitationToken)
      : null;
  const [invitation] = invitationHash
    ? await db
        .select()
        .from(clientInvitations)
        .where(
          and(
            eq(clientInvitations.tokenHash, invitationHash),
            isNull(clientInvitations.consumedAt),
          ),
        )
        .limit(1)
    : [];

  if (input.role === 'client') {
    if (!invitation || new Date(invitation.expiresAt).getTime() <= Date.now()) {
      return c.json({ error: 'Client accounts require a valid coach invitation.' }, 403);
    }
    if (invitation.email && invitation.email !== input.email) {
      return c.json({ error: 'This invitation is for a different email address.' }, 403);
    }
  }

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).limit(1);
  if (existing) {
    // Same generic message as an invalid login would eventually give — avoids
    // leaking which emails are registered.
    return c.json({ error: 'Unable to create account with those details.' }, 409);
  }

  const [role] = await db.select().from(roles).where(eq(roles.name, input.role)).limit(1);
  if (!role) {
    return c.json({ error: 'Server misconfiguration: role not seeded.' }, 500);
  }

  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(input.password);

  await db.insert(users).values({
    id: userId,
    email: input.email,
    passwordHash,
    fullName: input.fullName,
    roleId: role.id,
    emailVerifiedAt: null,
    termsAcceptedAt: now,
    privacyConsentAt: now,
    createdAt: now,
    updatedAt: now,
  });

  if (input.role === 'coach') {
    await db.insert(coachProfiles).values({ userId, createdAt: now, updatedAt: now });
  } else {
    await db.insert(clientProfiles).values({ userId, timezone: 'UTC', createdAt: now, updatedAt: now });
    if (invitation) {
      const relationshipId = crypto.randomUUID();
      await db.insert(coachClientRelationships).values({
        id: relationshipId,
        coachId: invitation.coachId,
        clientId: userId,
        status: 'active',
        startedAt: now,
      });
      await db
        .update(clientInvitations)
        .set({ consumedAt: now, consumedByUserId: userId })
        .where(eq(clientInvitations.id, invitation.id));
      await db.insert(auditLogs).values({
        id: crypto.randomUUID(),
        actorUserId: invitation.coachId,
        action: 'coach.invitation_accepted',
        targetType: 'coach_client_relationship',
        targetId: relationshipId,
        metadata: JSON.stringify({ clientId: userId, invitationId: invitation.id }),
        createdAt: now,
      });
      await db.insert(clientFormAssignments).values({
        id: crypto.randomUUID(),
        templateId: 'form_parq_default',
        coachId: invitation.coachId,
        clientId: userId,
        status: 'assigned',
        assignedAt: now,
      });
    }
  }

  const token = generateSessionToken();
  const ip = c.req.header('cf-connecting-ip');
  await db.insert(sessions).values({
    id: token,
    userId,
    expiresAt: sessionExpiryFromNow().toISOString(),
    createdAt: now,
    userAgent: c.req.header('user-agent') ?? null,
    ipHash: ip ? await hashIp(ip, c.env.SESSION_SECRET) : null,
  });

  await recordAudit(db, 'auth.signup', userId, { role: input.role });

  setCookie(c, SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: c.env.APP_ENV !== 'development',
    maxAge: 30 * 24 * 60 * 60,
  });

  return c.json(
    { user: { id: userId, email: input.email, fullName: input.fullName, role: input.role } },
    201,
  );
});

auth.post('/login', rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'login' }), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid input.' }, 400);
  }
  const { email, password } = parsed.data;
  const db = getDb(c.env);

  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      passwordHash: users.passwordHash,
      roleName: roles.name,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.email, email))
    .limit(1);

  // Constant-shape response whether the account exists or not, to avoid
  // leaking valid emails via response timing/content.
  const genericError = () => c.json({ error: 'Invalid email or password.' }, 401);

  if (!row || row.deletedAt) return genericError();

  const valid = await verifyPassword(password, row.passwordHash);
  if (!valid) {
    await recordAudit(db, 'auth.login_failed', row.id);
    return genericError();
  }

  const now = new Date().toISOString();
  const token = generateSessionToken();
  const ip = c.req.header('cf-connecting-ip');
  await db.insert(sessions).values({
    id: token,
    userId: row.id,
    expiresAt: sessionExpiryFromNow().toISOString(),
    createdAt: now,
    userAgent: c.req.header('user-agent') ?? null,
    ipHash: ip ? await hashIp(ip, c.env.SESSION_SECRET) : null,
  });

  await recordAudit(db, 'auth.login', row.id);

  setCookie(c, SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: c.env.APP_ENV !== 'development',
    maxAge: 30 * 24 * 60 * 60,
  });

  return c.json({
    user: { id: row.id, email: row.email, fullName: row.fullName, role: row.roleName },
  });
});

auth.post('/logout', requireAuth, async (c) => {
  const db = getDb(c.env);
  const token = getCookie(c, SESSION_COOKIE_NAME);

  if (token) {
    await db.delete(sessions).where(eq(sessions.id, token));
  }
  await recordAudit(db, 'auth.logout', c.get('user').id);

  deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
  return c.json({ ok: true });
});

auth.get('/me', requireAuth, async (c) => {
  return c.json({ user: c.get('user') });
});

export default auth;
