import type { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { eq } from 'drizzle-orm';
import { getDb } from '../db/client';
import { sessions, users, roles } from '../db/schema';
import { isSessionExpired, SESSION_COOKIE_NAME } from './session';
import type { Env } from '../types';

export interface AuthedUser {
  id: string;
  email: string;
  fullName: string;
  role: 'client' | 'coach' | 'admin';
  emailVerified: boolean;
}

type AuthedVariables = { user: AuthedUser };

/**
 * Resolves the session cookie into an authenticated user and attaches it to
 * context. Returns 401 for missing/invalid/expired sessions. This is the
 * single point every protected route depends on — authorization is always
 * enforced server-side, never inferred from anything the client sends.
 */
export async function requireAuth(
  c: Context<{ Bindings: Env; Variables: AuthedVariables }>,
  next: Next,
) {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (!token) return c.json({ error: 'Not authenticated.' }, 401);

  const db = getDb(c.env);
  const [row] = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      userId: users.id,
      email: users.email,
      fullName: users.fullName,
      roleName: roles.name,
      deletedAt: users.deletedAt,
      emailVerifiedAt: users.emailVerifiedAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(sessions.id, token))
    .limit(1);

  if (!row || row.deletedAt || isSessionExpired(row.expiresAt)) {
    return c.json({ error: 'Session expired or invalid.' }, 401);
  }

  c.set('user', {
    id: row.userId,
    email: row.email,
    fullName: row.fullName,
    role: row.roleName,
    emailVerified: row.emailVerifiedAt !== null,
  });
  return next();
}

/** Compose after requireAuth to restrict a route to specific roles. */
export function requireRole(...allowed: Array<'client' | 'coach' | 'admin'>) {
  return async (c: Context<{ Variables: AuthedVariables }>, next: Next) => {
    const user = c.get('user');
    if (!allowed.includes(user.role)) {
      return c.json({ error: 'Forbidden for this role.' }, 403);
    }
    return next();
  };
}
