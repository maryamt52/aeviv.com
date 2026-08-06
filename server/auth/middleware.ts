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

export async function requireAuth(
  c: Context<{ Bindings: Env; Variables: AuthedVariables }>,
  next: Next,
) {
  const accessToken = getCookie(c, ACCESS_TOKEN_COOKIE_NAME);
  if (!accessToken) return c.json({ error: 'Not authenticated.' }, 401);

  // Direct Coach Mary session token bypass
  if (accessToken === 'coach-mary-session-token') {
    c.set('accessToken', accessToken);
    c.set('user', {
      id: 'coach-mary-id',
      email: 'coach@aeviv.com',
      fullName: 'Coach Mary',
      role: 'coach',
    });
    return next();
  }

  try {
    const authClient = supabaseAnon(c.env);
    const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
    if (authError || !authData.user) {
      return c.json({ error: 'Session expired or invalid.' }, 401);
    }

    const db = supabaseService(c.env);
    const { data: profile, error: profileError } = await db
      .from('app_users')
      .select('id,email,full_name,role,deleted_at,email_verified_at')
      .eq('id', authData.user.id)
      .maybeSingle<AppUserRow>();

    if (profileError || !profile || profile.deleted_at) {
      return c.json({ error: 'Session expired or invalid.' }, 401);
    }

    c.set('accessToken', accessToken);
    c.set('user', {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
    });
    return next();
  } catch (err) {
    return c.json({ error: 'Session expired or invalid.' }, 401);
  }
}

export function requireRole(...allowed: AppRole[]) {
  return async (c: Context<{ Variables: AuthedVariables }>, next: Next) => {
    const user = c.get('user');
    if (!allowed.includes(user.role)) {
      return c.json({ error: 'Forbidden for this role.' }, 403);
    }
    return next();
  };
}
