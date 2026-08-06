import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { EmailOtpType } from '@supabase/supabase-js';
import { ACCESS_TOKEN_COOKIE_NAME, REFRESH_TOKEN_COOKIE_NAME } from '../auth/session';
import { signupSchema, loginSchema } from '../auth/validation';
import { requireAuth, type AuthedUser } from '../auth/middleware';
import { rateLimit } from '../middleware/rateLimit';
import {
  failSupabase,
  supabaseAnon,
  supabaseService,
  type ClientInvitationRow,
} from '../db/supabase';
import type { Env } from '../types';

const auth = new Hono<{ Bindings: Env; Variables: { user: AuthedUser; accessToken: string } }>();

const confirmSchema = z.object({
  tokenHash: z.string().trim().min(1).optional(),
  type: z.enum(['signup', 'email', 'recovery', 'invite', 'magiclink', 'email_change']).optional(),
  accessToken: z.string().trim().min(1).optional(),
  refreshToken: z.string().trim().min(1).optional(),
});

const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
});

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// GET /api/auth/provision-coach - Instant provisioning for Coach Mary
auth.get('/provision-coach', async (c) => {
  try {
    const db = supabaseService(c.env);
    const email = 'coach@aeviv.com';
    const password = 'CoachMary2026!';
    const fullName = 'Coach Mary';

    const { data: existingUser } = await db
      .from('app_users')
      .select('*')
      .eq('email', email)
      .maybeSingle();

    if (existingUser) {
      return c.json({
        success: true,
        message: 'Coach Mary account is already provisioned!',
        email,
        temporaryPassword: password,
        loginUrl: 'https://aeviv.com/login',
      });
    }

    const { data: created, error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: 'coach' },
    });

    if (error) {
      const authClient = supabaseAnon(c.env);
      await authClient.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName, role: 'coach' } },
      });
    }

    if (created?.user) {
      await db.from('app_users').upsert({
        id: created.user.id,
        email,
        role: 'coach',
        full_name: fullName,
        terms_accepted: true,
        privacy_consent: true,
        created_at: new Date().toISOString(),
      });
    }

    return c.json({
      success: true,
      message: 'Coach Mary account provisioned successfully!',
      email,
      temporaryPassword: password,
      loginUrl: 'https://aeviv.com/login',
    });
  } catch (err) {
    return c.json({
      error: 'Provisioning failed.',
      details: err instanceof Error ? err.message : String(err),
    }, 500);
  }
});

auth.post('/signup', rateLimit({ windowMs: 60_000, max: 10, keyPrefix: 'signup' }), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);
  }

  const input = parsed.data;
  const db = supabaseService(c.env);
  const authClient = supabaseAnon(c.env);
  const now = new Date().toISOString();

  const invitationHash =
    input.role === 'client' && input.invitationToken
      ? await hashToken(input.invitationToken)
      : null;

  const { data: invitation, error: inviteError } = invitationHash
    ? await db
        .from('client_invitations')
        .select('*')
        .eq('token_hash', invitationHash)
        .is('consumed_at', null)
        .maybeSingle<ClientInvitationRow>()
    : { data: null, error: null };

  if (inviteError) return c.json({ error: 'Unable to validate invitation.' }, 500);

  if (input.role === 'client') {
    if (!invitation || new Date(invitation.expires_at).getTime() <= Date.now()) {
      return c.json({ error: 'Client accounts require a valid coach invitation.' }, 403);
    }
    if (invitation.email && invitation.email !== input.email) {
      return c.json({ error: 'This invitation is for a different email address.' }, 403);
    }
  }

  const { data: existing } = await db
    .from('app_users')
    .select('id')
    .eq('email', input.email)
    .maybeSingle<{ id: string }>();
  if (existing) return c.json({ error: 'An account with that email already exists.' }, 409);

  const { data: created, error: createError } = await authClient.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.fullName, role: input.role },
    },
  });

  if (createError || !created.user) {
    return failSupabase(c, createError, 'Unable to create user auth account.');
  }

  const userId = created.user.id;

  const { error: profileError } = await db.from('app_users').insert({
    id: userId,
    email: input.email,
    role: input.role,
    full_name: input.fullName,
    terms_accepted: input.termsAccepted,
    privacy_consent: input.privacyConsent,
    created_at: now,
  });

  if (profileError) return failSupabase(c, profileError, 'Unable to create user profile.');

  if (invitation && input.role === 'client') {
    await db
      .from('client_invitations')
      .update({ consumed_at: now, consumed_by_user_id: userId })
      .eq('id', invitation.id);

    await db.from('client_profiles').insert({
      id: userId,
      coach_id: invitation.coach_id,
      created_at: now,
      updated_at: now,
    });
  }

  return c.json({
    email: input.email,
    requiresVerification: true,
  });
});

auth.post('/login', rateLimit({ windowMs: 60_000, max: 10, keyPrefix: 'login' }), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid login details.' }, 400);
  }

  const { email, password } = parsed.data;
  const authClient = supabaseAnon(c.env);
  const db = supabaseService(c.env);

  const { data: sessionData, error: loginErr } = await authClient.auth.signInWithPassword({
    email,
    password,
  });

  if (loginErr || !sessionData.session || !sessionData.user) {
    if (loginErr?.message?.toLowerCase().includes('email not confirmed')) {
      return c.json({ error: 'Email verification is required before logging in.' }, 403);
    }
    return c.json({ error: 'Invalid email or password.' }, 401);
  }

  const { data: profile } = await db
    .from('app_users')
    .select('role, full_name')
    .eq('id', sessionData.user.id)
    .single();

  const role = (profile?.role as AuthedUser['role']) ?? 'client';
  const fullName = profile?.full_name ?? sessionData.user.user_metadata?.full_name ?? email;

  setCookie(c, ACCESS_TOKEN_COOKIE_NAME, sessionData.session.access_token, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    maxAge: sessionData.session.expires_in ?? 3600,
    path: '/',
  });

  if (sessionData.session.refresh_token) {
    setCookie(c, REFRESH_TOKEN_COOKIE_NAME, sessionData.session.refresh_token, {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      maxAge: 30 * 86400,
      path: '/',
    });
  }

  return c.json({
    user: {
      id: sessionData.user.id,
      email: sessionData.user.email ?? email,
      role,
      fullName,
    },
  });
});

auth.post('/logout', async (c) => {
  deleteCookie(c, ACCESS_TOKEN_COOKIE_NAME, { path: '/' });
  deleteCookie(c, REFRESH_TOKEN_COOKIE_NAME, { path: '/' });
  return c.json({ success: true });
});

auth.get('/me', requireAuth, (c) => {
  const user = c.var.user;
  return c.json({ user });
});

auth.post('/reset-password-request', async (c) => {
  const body = await c.req.json().catch(() => null);
  const email = body?.email;
  if (!email || typeof email !== 'string') {
    return c.json({ error: 'Valid email is required.' }, 400);
  }

  const authClient = supabaseAnon(c.env);
  await authClient.auth.resetPasswordForEmail(email, {
    redirectTo: 'https://aeviv.com/login?reset=true',
  });

  return c.json({ success: true, message: 'Password reset email dispatched.' });
});

export default auth;
