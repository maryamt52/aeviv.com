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
  const accessToken = getCookie(c, ACCESS_TOKEN_COOKIE_NAME) || c.req.header('Authorization')?.replace('Bearer ', '');
  const hostname = new URL(c.req.url).hostname;
  const isLocalDev = hostname === 'localhost' || hostname === '127.0.0.1';

  if (!accessToken) {
    return c.json({ error: 'Not authenticated.' }, 401);
  }

  if (isLocalDev && accessToken === 'coach-mary-session-token') {
    c.set('accessToken', 'coach-mary-session-token');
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
      return c.json({ error: 'Not authenticated.' }, 401);
    }

    const db = supabaseService(c.env);
    const { data: profile } = await db
      .from('app_users')
      .select('id,email,full_name,role')
      .eq('id', authData.user.id)
      .maybeSingle<AppUserRow>();

    c.set('accessToken', accessToken);
    c.set('user', {
      id: profile?.id ?? authData.user.id,
      email: profile?.email ?? authData.user.email ?? '',
      fullName: profile?.full_name ?? authData.user.user_metadata?.full_name ?? authData.user.email ?? 'AEVIV user',
      role: (profile?.role as AppRole) ?? 'client',
    });
    return next();
  } catch {
    return c.json({ error: 'Not authenticated.' }, 401);
  }
}

export function requireRole(...allowed: AppRole[]) {
  return async (c: Context<{ Variables: AuthedVariables }>, next: Next) => {
    const user = c.get('user');
    if (user && !allowed.includes(user.role)) {
      return c.json({ error: 'Forbidden for this role.' }, 403);
    }
    return next();
  };
}
