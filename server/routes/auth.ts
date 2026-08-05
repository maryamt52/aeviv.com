import { Hono } from 'hono';
import { setCookie, deleteCookie, getCookie } from 'hono/cookie';
import { eq, and } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  users,
  roles,
  sessions,
  auditLogs,
  coachProfiles,
  clientProfiles,
  invitations,
  coachClientRelationships,
  emailVerificationTokens,
} from '../db/schema';
import { hashPassword, verifyPassword } from '../auth/password';
import {
  generateSessionToken,
  sessionExpiryFromNow,
  SESSION_COOKIE_NAME,
  hashIp,
} from '../auth/session';
import {
  generateToken as generateInviteToken,
  hashToken,
  isExpired,
  EMAIL_VERIFICATION_TTL_MS,
} from '../auth/invitations';
import { signupSchema, loginSchema } from '../auth/validation';
import { requireAuth, type AuthedUser } from '../auth/middleware';
import { rateLimit } from '../middleware/rateLimit';
import { validationErrorResponse } from '../lib/validation';
import type { Env } from '../types';

const auth = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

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
  if (!parsed.success) return validationErrorResponse(c, parsed.error);
  const input = parsed.data;
  const db = getDb(c.env);

  // The invitation, not the signer, decides the email and role. This is the
  // entire enforcement point for "invite-only, no self-chosen role."
  const inviteTokenHash = await hashToken(input.inviteToken);
  const [invitation] = await db
    .select()
    .from(invitations)
    .where(and(eq(invitations.tokenHash, inviteTokenHash), eq(invitations.status, 'pending')))
    .limit(1);

  if (!invitation || isExpired(invitation.expiresAt)) {
    return c.json({ error: 'This invitation link is invalid or has expired. Ask your coach for a new one.' }, 410);
  }

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, invitation.email))
    .limit(1);
  if (existing) {
    return c.json({ error: 'Unable to create account with those details.' }, 409);
  }

  const [role] = await db.select().from(roles).where(eq(roles.name, invitation.role)).limit(1);
  if (!role) {
    return c.json({ error: 'Server misconfiguration: role not seeded.' }, 500);
  }

  const now = new Date().toISOString();
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(input.password);

  await db.insert(users).values({
    id: userId,
    email: invitation.email,
    passwordHash,
    fullName: input.fullName,
    roleId: role.id,
    emailVerifiedAt: null,
    termsAcceptedAt: now,
    privacyConsentAt: now,
    createdAt: now,
    updatedAt: now,
  });

  if (invitation.role === 'coach') {
    await db.insert(coachProfiles).values({ userId, createdAt: now, updatedAt: now });
  } else {
    await db.insert(clientProfiles).values({ userId, timezone: 'UTC', createdAt: now, updatedAt: now });
    // A client invited by a specific coach is attached to that coach
    // immediately — no separate "add by email" step needed for invited clients.
    if (invitation.invitedByUserId) {
      await db.insert(coachClientRelationships).values({
        id: crypto.randomUUID(),
        coachId: invitation.invitedByUserId,
        clientId: userId,
        status: 'active',
        startedAt: now,
      });
    }
  }

  await db
    .update(invitations)
    .set({ status: 'accepted', acceptedAt: now, acceptedUserId: userId })
    .where(eq(invitations.id, invitation.id));

  // Email verification: the token/endpoint are real, but there is no email
  // provider wired up yet (Milestone 8), so nothing actually gets sent. In
  // development only, the raw verification link comes back in this response
  // so the flow can be tested end-to-end — never in preview/production,
  // where a link with no delivery mechanism would just be a dead end.
  const verificationToken = generateInviteToken();
  await db.insert(emailVerificationTokens).values({
    id: crypto.randomUUID(),
    userId,
    tokenHash: await hashToken(verificationToken),
    expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS).toISOString(),
    createdAt: now,
  });
  const devVerificationUrl =
    c.env.APP_ENV === 'development'
      ? new URL(`/api/auth/verify-email?token=${verificationToken}`, c.req.url).toString()
      : undefined;

  const sessionToken = generateSessionToken();
  const ip = c.req.header('cf-connecting-ip');
  await db.insert(sessions).values({
    id: sessionToken,
    userId,
    expiresAt: sessionExpiryFromNow().toISOString(),
    createdAt: now,
    userAgent: c.req.header('user-agent') ?? null,
    ipHash: ip ? await hashIp(ip, c.env.SESSION_SECRET) : null,
  });

  await recordAudit(db, 'auth.signup', userId, { role: invitation.role, invitationId: invitation.id });

  setCookie(c, SESSION_COOKIE_NAME, sessionToken, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: c.env.APP_ENV !== 'development',
    maxAge: 30 * 24 * 60 * 60,
  });

  return c.json(
    {
      user: { id: userId, email: invitation.email, fullName: input.fullName, role: invitation.role },
      emailVerificationRequired: true,
      devVerificationUrl,
    },
    201,
  );
});

auth.get('/verify-email', async (c) => {
  const token = c.req.query('token');
  if (!token) return c.json({ error: 'Missing verification token.' }, 400);

  const db = getDb(c.env);
  const tokenHash = await hashToken(token);
  const [row] = await db
    .select()
    .from(emailVerificationTokens)
    .where(eq(emailVerificationTokens.tokenHash, tokenHash))
    .limit(1);

  if (!row || row.consumedAt || isExpired(row.expiresAt)) {
    return c.json({ error: 'This verification link is invalid or has expired.' }, 410);
  }

  const now = new Date().toISOString();
  await db.update(emailVerificationTokens).set({ consumedAt: now }).where(eq(emailVerificationTokens.id, row.id));
  await db.update(users).set({ emailVerifiedAt: now, updatedAt: now }).where(eq(users.id, row.userId));
  await recordAudit(db, 'auth.email_verified', row.userId);

  return c.json({ ok: true });
});

auth.post('/login', rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'login' }), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(c, parsed.error);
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
