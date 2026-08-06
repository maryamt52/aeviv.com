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

async function recordAudit(
  env: Env,
  action: string,
  actorUserId: string | null,
  metadata?: Record<string, unknown>,
) {
  const db = supabaseService(env);
  await db.from('audit_logs').insert({
    id: crypto.randomUUID(),
    actor_user_id: actorUserId,
    action,
    target_type: 'user',
    target_id: actorUserId,
    metadata: metadata ?? null,
    created_at: new Date().toISOString(),
  });
}

function setSupabaseSessionCookies(
  c: Parameters<typeof setCookie>[0],
  session: { access_token: string; refresh_token: string; expires_in?: number },
) {
  const secure = c.env.APP_ENV !== 'development';
  setCookie(c, ACCESS_TOKEN_COOKIE_NAME, session.access_token, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure,
    maxAge: session.expires_in ?? 60 * 60,
  });
  setCookie(c, REFRESH_TOKEN_COOKIE_NAME, session.refresh_token, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure,
    maxAge: 30 * 24 * 60 * 60,
  });
}

function clearSupabaseSessionCookies(c: Parameters<typeof deleteCookie>[0]) {
  deleteCookie(c, ACCESS_TOKEN_COOKIE_NAME, { path: '/' });
  deleteCookie(c, REFRESH_TOKEN_COOKIE_NAME, { path: '/' });
}

function emailRedirectTo(c: Parameters<typeof setCookie>[0]) {
  return `${new URL(c.req.url).origin}/auth/confirm`;
}

async function loadVerifiedProfile(env: Env, userId: string, emailConfirmedAt: string | null | undefined) {
  const db = supabaseService(env);
  const { data: profile, error } = await db
    .from('app_users')
    .select('id,email,full_name,role,deleted_at,email_verified_at')
    .eq('id', userId)
    .maybeSingle<{
      id: string;
      email: string;
      full_name: string;
      role: 'client' | 'coach' | 'admin';
      deleted_at: string | null;
      email_verified_at: string | null;
    }>();
  if (error || !profile || profile.deleted_at) return null;
  if (!profile.email_verified_at && emailConfirmedAt) {
    await db
      .from('app_users')
      .update({ email_verified_at: emailConfirmedAt, updated_at: new Date().toISOString() })
      .eq('id', profile.id);
    profile.email_verified_at = emailConfirmedAt;
  }
  if (!profile.email_verified_at) return null;
  return profile;
}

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

  const { data: existing, error: existingError } = await db
    .from('app_users')
    .select('id')
    .eq('email', input.email)
    .maybeSingle<{ id: string }>();
  if (existingError) return c.json({ error: 'Unable to create account with those details.' }, 500);
  if (existing) return c.json({ error: 'Unable to create account with those details.' }, 409);

  const { data: created, error: createError } = await authClient.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.fullName, role: input.role },
      emailRedirectTo: emailRedirectTo(c),
    },
  });
  if (createError || !created.user) {
    if (createError?.status === 429 || createError?.message.toLowerCase().includes('rate limit')) {
      return c.json({ error: 'Verification email rate limit exceeded. Please try again later.' }, 429);
    }
    return c.json({ error: 'Unable to create account with those details.' }, 409);
  }

  const userId = created.user.id;
  const { error: profileError } = await db.from('app_users').insert({
    id: userId,
    email: input.email,
    full_name: input.fullName,
    role: input.role,
    email_verified_at: null,
    terms_accepted_at: now,
    privacy_consent_at: now,
    created_at: now,
    updated_at: now,
  });

  if (profileError) {
    await db.auth.admin.deleteUser(userId).catch(() => undefined);
    throw failSupabase(profileError, 'Unable to create account profile');
  }

  if (input.role === 'coach') {
    await db.from('coach_profiles').insert({ user_id: userId, created_at: now, updated_at: now });
  } else {
    await db.from('client_profiles').insert({ user_id: userId, timezone: 'UTC', created_at: now, updated_at: now });
    if (invitation) {
      const relationshipId = crypto.randomUUID();
      await db.from('coach_client_relationships').insert({
        id: relationshipId,
        coach_id: invitation.coach_id,
        client_id: userId,
        status: 'active',
        started_at: now,
      });
      await db
        .from('client_invitations')
        .update({ consumed_at: now, consumed_by_user_id: userId })
        .eq('id', invitation.id);
      await db.from('audit_logs').insert({
        id: crypto.randomUUID(),
        actor_user_id: invitation.coach_id,
        action: 'coach.invitation_accepted',
        target_type: 'coach_client_relationship',
        target_id: relationshipId,
        metadata: { clientId: userId, invitationId: invitation.id },
        created_at: now,
      });
      await db.from('client_form_assignments').insert({
        id: crypto.randomUUID(),
        template_id: 'form_parq_default',
        coach_id: invitation.coach_id,
        client_id: userId,
        status: 'assigned',
        assigned_at: now,
      });
    }
  }

  await recordAudit(c.env, 'auth.signup', userId, { role: input.role });

  return c.json(
    {
      requiresEmailVerification: true,
      email: input.email,
      message: 'Check your email to verify your account before logging in.',
    },
    201,
  );
});

auth.post('/confirm', rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'confirm' }), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid verification link.' }, 400);

  const authClient = supabaseAnon(c.env);
  let session: { access_token: string; refresh_token: string; expires_in?: number } | null = null;
  let userId: string | null = null;
  let emailConfirmedAt: string | null | undefined;

  if (parsed.data.tokenHash && parsed.data.type) {
    const { data, error } = await authClient.auth.verifyOtp({
      token_hash: parsed.data.tokenHash,
      type: parsed.data.type as EmailOtpType,
    });
    if (error || !data.user) return c.json({ error: 'Verification link is invalid or expired.' }, 400);
    session = data.session;
    userId = data.user.id;
    emailConfirmedAt = data.user.email_confirmed_at;
  } else if (parsed.data.accessToken && parsed.data.refreshToken) {
    const { data, error } = await authClient.auth.getUser(parsed.data.accessToken);
    if (error || !data.user) return c.json({ error: 'Verification link is invalid or expired.' }, 400);
    session = {
      access_token: parsed.data.accessToken,
      refresh_token: parsed.data.refreshToken,
      expires_in: 60 * 60,
    };
    userId = data.user.id;
    emailConfirmedAt = data.user.email_confirmed_at;
  } else {
    return c.json({ error: 'Verification link is incomplete.' }, 400);
  }

  const profile = await loadVerifiedProfile(c.env, userId, emailConfirmedAt);
  if (!profile || !session) return c.json({ error: 'Email verification could not be completed.' }, 400);

  await recordAudit(c.env, 'auth.email_verified', profile.id);
  setSupabaseSessionCookies(c, session);
  return c.json({
    user: { id: profile.id, email: profile.email, fullName: profile.full_name, role: profile.role },
  });
});

auth.post('/resend-verification', rateLimit({ windowMs: 60_000, max: 5, keyPrefix: 'resend-verification' }), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = resendVerificationSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid email address.' }, 400);

  const authClient = supabaseAnon(c.env);
  await authClient.auth.resend({
    type: 'signup',
    email: parsed.data.email,
    options: { emailRedirectTo: emailRedirectTo(c) },
  }).catch(() => undefined);

  return c.json({
    ok: true,
    message: 'If an unverified account exists for this email, a new verification link has been sent.',
  });
});

auth.post('/login', rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'login' }), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid input.' }, 400);
  }

  const authClient = supabaseAnon(c.env);
  const { data, error } = await authClient.auth.signInWithPassword(parsed.data);
  const genericError = () => c.json({ error: 'Invalid email or password.' }, 401);
  if (error || !data.session || !data.user) {
    if (error?.message.toLowerCase().includes('email not confirmed')) {
      return c.json({ error: 'Please verify your email before logging in.', code: 'email_not_verified' }, 403);
    }
    return genericError();
  }

  const profile = await loadVerifiedProfile(c.env, data.user.id, data.user.email_confirmed_at);
  if (!profile) return c.json({ error: 'Please verify your email before logging in.', code: 'email_not_verified' }, 403);

  await recordAudit(c.env, 'auth.login', profile.id);
  setSupabaseSessionCookies(c, data.session);
  return c.json({
    user: { id: profile.id, email: profile.email, fullName: profile.full_name, role: profile.role },
  });
});

auth.post('/logout', requireAuth, async (c) => {
  const accessToken = c.get('accessToken') || getCookie(c, ACCESS_TOKEN_COOKIE_NAME);
  await recordAudit(c.env, 'auth.logout', c.get('user').id);

  if (accessToken) {
    await fetch(`${c.env.SUPABASE_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: c.env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
    }).catch(() => undefined);
  }

  clearSupabaseSessionCookies(c);
  return c.json({ ok: true });
});

auth.get('/me', requireAuth, async (c) => {
  return c.json({ user: c.get('user') });
});

export default auth;
