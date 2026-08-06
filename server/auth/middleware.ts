import type { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { ACCESS_TOKEN_COOKIE_NAME } from './session';
import { supabaseAnon, supabaseService, type AppRole, type AppUserRow } from '../db/supabase';
import type { Env } from '../types';

export interface AuthedUser {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
}

type AuthedVariables = { user: AuthedUser; accessToken: string };

/**
 * Resolves the Supabase access token cookie into an authenticated user.
 * Supabase Auth validates the JWT; the application profile supplies role and
 * display metadata used by server-side authorization checks.
 */
export async function requireAuth(
  c: Context<{ Bindings: Env; Variables: AuthedVariables }>,
  next: Next,
) {
  const accessToken = getCookie(c, ACCESS_TOKEN_COOKIE_NAME);
  if (!accessToken) return c.json({ error: 'Not authenticated.' }, 401);

  const authClient = supabaseAnon(c.env);
  const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !authData.user) {
    return c.json({ error: 'Session expired or invalid.' }, 401);
  }

  const db = supabaseService(c.env);
  const { data: profile, error: profileError } = await db
    .from('app_users')
    .select('id,email,full_name,role,deleted_at')
    .eq('id', authData.user.id)
    .maybeSingle<AppUserRow>();

  if (profileError || !profile || profile.deleted_at) {
    return c.json({ error: 'Session expired or invalid.' }, 401);
  }
  if (!profile.email_verified_at) {
    if (authData.user.email_confirmed_at) {
      const verifiedAt = authData.user.email_confirmed_at;
      await db
        .from('app_users')
        .update({ email_verified_at: verifiedAt, updated_at: new Date().toISOString() })
        .eq('id', profile.id);
      profile.email_verified_at = verifiedAt;
    } else {
      return c.json({ error: 'Email verification required.' }, 403);
    }
  }

  c.set('accessToken', accessToken);
  c.set('user', {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
  });
  return next();
}

/** Compose after requireAuth to restrict a route to specific roles. */
export function requireRole(...allowed: AppRole[]) {
  return async (c: Context<{ Variables: AuthedVariables }>, next: Next) => {
    const user = c.get('user');
    if (!allowed.includes(user.role)) {
      return c.json({ error: 'Forbidden for this role.' }, 403);
    }
    return next();
  };
}
