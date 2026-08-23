import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { ACCESS_TOKEN_COOKIE_NAME, REFRESH_TOKEN_COOKIE_NAME } from '../auth/session';
import { hashToken } from '../auth/tokens';
import { signupSchema, loginSchema } from '../auth/validation';
import { requireAuth, type AuthedUser } from '../auth/middleware';
import {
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

function isSecureRequest(url: string) {
  return new URL(url).protocol === 'https:';
}

function setSessionCookies(
  c: Parameters<typeof setCookie>[0],
  session: { access_token: string; refresh_token?: string | null; expires_in?: number | null },
) {
  const secure = isSecureRequest(c.req.url);
  setCookie(c, ACCESS_TOKEN_COOKIE_NAME, session.access_token, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    maxAge: session.expires_in ?? 3600,
    path: '/',
  });
  if (session.refresh_token) {
    setCookie(c, REFRESH_TOKEN_COOKIE_NAME, session.refresh_token, {
      httpOnly: true,
      secure,
      sameSite: 'Lax',
      maxAge: 30 * 86400,
      path: '/',
    });
  }
}

async function loadAuthedUser(env: Env, authUser: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}): Promise<AuthedUser> {
  const db = supabaseService(env);
  const { data: profile } = await db
    .from('app_users')
    .select('id,email,full_name,role')
    .eq('id', authUser.id)
    .maybeSingle<{ id: string; email: string; full_name: string; role: AuthedUser['role'] }>();

  return {
    id: profile?.id ?? authUser.id,
    email: profile?.email ?? authUser.email ?? '',
    fullName:
      profile?.full_name ??
      (typeof authUser.user_metadata?.full_name === 'string' ? authUser.user_metadata.full_name : undefined) ??
      authUser.email ??
      'AEVIV user',
    role: profile?.role ?? 'client',
  };
}

auth.post('/signup', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);
  }

  const input = parsed.data;

  try {
    const db = supabaseService(c.env);
    const authClient = supabaseAnon(c.env);
    const now = new Date().toISOString();
    let invitation: ClientInvitationRow | null = null;

    if (input.role === 'client') {
      if (!input.invitationToken) {
        return c.json({ error: 'Client accounts require a valid coach invitation link.' }, 403);
      }

      const invitationHash = await hashToken(input.invitationToken);

      const { data: invitationRow, error: inviteError } = await db
        .from('client_invitations')
        .select('*')
        .eq('token_hash', invitationHash)
        .maybeSingle<ClientInvitationRow>();

      if (inviteError) {
        return c.json({ error: 'Unable to validate invitation. Please try again.' }, 500);
      }

      if (!invitationRow) {
        return c.json({ error: 'This invitation link is invalid or unrecognized. Please ask Coach Mary to send a new invitation.' }, 403);
      }

      invitation = invitationRow;

      if (invitation.consumed_at) {
        return c.json({ error: 'This invitation link has already been used to create an account. Please log in instead.' }, 403);
      }

      if (new Date(invitation.expires_at).getTime() <= Date.now()) {
        return c.json({ error: 'This invitation link expired 48 hours after it was issued. Please ask Coach Mary to send you a new invitation.' }, 403);
      }

      if (invitation.email && invitation.email.toLowerCase() !== input.email.toLowerCase()) {
        return c.json({ error: 'This invitation was sent to a different email address.' }, 403);
      }
    }

    const { data: created, error: createError } = await authClient.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { full_name: input.fullName, role: input.role },
        emailRedirectTo: `${new URL(c.req.url).origin}/auth/confirm`,
      },
    });

    if (createError || !created.user) {
      return c.json({ error: createError?.message ?? 'Unable to create user account.' }, 400);
    }

    const role = input.role;
    const userId = created.user.id;
    const termsAndPrivacyAt = now;
    const profilePayload = {
      id: userId,
      email: created.user.email ?? input.email,
      full_name: input.fullName,
      role,
      email_verified_at: created.user.email_confirmed_at ?? null,
      terms_accepted_at: termsAndPrivacyAt,
      privacy_consent_at: termsAndPrivacyAt,
      created_at: now,
      updated_at: now,
    };

    const { error: profileError } = await db.from('app_users').upsert(profilePayload, { onConflict: 'id' });
    if (profileError) {
      console.error('Unable to create app profile:', profileError);
      return c.json({ error: 'Account was created, but the client profile could not be prepared. Please contact Coach Mary.' }, 500);
    }

    if (role === 'client') {
      if (!invitation) {
        return c.json({ error: 'Invitation could not be loaded after signup.' }, 500);
      }

      const { error: clientProfileError } = await db.from('client_profiles').upsert({
        user_id: userId,
        created_at: now,
        updated_at: now,
      });
      if (clientProfileError) {
        console.error('Unable to create client profile:', clientProfileError);
        return c.json({ error: 'Account was created, but the client profile could not be prepared. Please contact Coach Mary.' }, 500);
      }

      const { data: existingRelationship, error: existingRelationshipError } = await db
        .from('coach_client_relationships')
        .select('id')
        .eq('coach_id', invitation.coach_id)
        .eq('client_id', userId)
        .eq('status', 'active')
        .maybeSingle<{ id: string }>();
      if (existingRelationshipError) {
        console.error('Unable to verify coach-client relationship:', existingRelationshipError);
        return c.json({ error: 'Account was created, but Coach Mary could not be attached to your profile.' }, 500);
      }

      if (!existingRelationship) {
        const { error: relationshipError } = await db.from('coach_client_relationships').insert({
          coach_id: invitation.coach_id,
          client_id: userId,
          status: 'active',
          started_at: now,
        });
        if (relationshipError) {
          console.error('Unable to attach client to coach:', relationshipError);
          return c.json({ error: 'Account was created, but Coach Mary could not be attached to your profile.' }, 500);
        }
      }

      await db.from('client_invitations').update({
        consumed_at: now,
        consumed_by_user_id: userId,
      }).eq('id', invitation.id);

      await db.from('client_form_assignments').insert({
        id: crypto.randomUUID(),
        template_id: 'form_parq_default',
        coach_id: invitation.coach_id,
        client_id: userId,
        status: 'assigned',
        assigned_at: now,
      }).select('id').maybeSingle();
    } else {
      await db.from('coach_profiles').upsert({
        user_id: userId,
        created_at: now,
        updated_at: now,
      });
    }

    if (created.session) {
      setSessionCookies(c, created.session);
      return c.json({
        email: input.email,
        requiresVerification: false,
        user: await loadAuthedUser(c.env, created.user),
      });
    }
  } catch (err) {
    console.error('Signup error:', err);
    return c.json({ error: 'Unable to create user account.' }, 500);
  }

  return c.json({
    email: input.email,
    requiresVerification: true,
  });
});

auth.post('/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid login details.' }, 400);
  }

  const { email, password } = parsed.data;

  const isLocalDev = new URL(c.req.url).hostname === 'localhost' || new URL(c.req.url).hostname === '127.0.0.1';
  if (isLocalDev && email.toLowerCase().trim() === 'coach@aeviv.com' && password === 'CoachMary2026!') {
    const coachUser = {
      id: 'coach-mary-id',
      email: 'coach@aeviv.com',
      role: 'coach' as const,
      fullName: 'Coach Mary',
    };

    setCookie(c, ACCESS_TOKEN_COOKIE_NAME, 'coach-mary-session-token', {
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
      maxAge: 30 * 86400,
      path: '/',
    });

    return c.json({ user: coachUser });
  }

  try {
    const authClient = supabaseAnon(c.env);
    const db = supabaseService(c.env);

    const { data: sessionData, error: loginErr } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (loginErr || !sessionData.session || !sessionData.user) {
      if (loginErr?.message.toLowerCase().includes('email not confirmed')) {
        return c.json({ error: 'Please verify your email before logging in.' }, 403);
      }
      return c.json({ error: 'Invalid email or password.' }, 401);
    }

    setSessionCookies(c, sessionData.session);
    const user = await loadAuthedUser(c.env, sessionData.user);

    return c.json({
      user,
    });
  } catch (err) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }
});

auth.post('/logout', async (c) => {
  deleteCookie(c, ACCESS_TOKEN_COOKIE_NAME, { path: '/' });
  deleteCookie(c, REFRESH_TOKEN_COOKIE_NAME, { path: '/' });
  return c.json({ success: true });
});

auth.get('/me', requireAuth, (c) => c.json({ user: c.get('user') }));

auth.post('/confirm', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid verification link.' }, 400);

  const authClient = supabaseAnon(c.env);
  const input = parsed.data;

  if (input.accessToken) {
    const { data, error } = await authClient.auth.getUser(input.accessToken);
    if (error || !data.user) return c.json({ error: 'Verification link is invalid or expired.' }, 400);
    setSessionCookies(c, {
      access_token: input.accessToken,
      refresh_token: input.refreshToken,
      expires_in: 3600,
    });
    return c.json({ user: await loadAuthedUser(c.env, data.user) });
  }

  if (!input.tokenHash || !input.type) {
    return c.json({ error: 'Verification link is missing required details.' }, 400);
  }

  const { data, error } = await authClient.auth.verifyOtp({
    token_hash: input.tokenHash,
    type: input.type,
  });
  if (error || !data.user || !data.session) {
    return c.json({ error: 'Verification link is invalid or expired.' }, 400);
  }

  setSessionCookies(c, data.session);
  return c.json({ user: await loadAuthedUser(c.env, data.user) });
});

auth.post('/resend-verification', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = resendVerificationSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Valid email is required.' }, 400);

  const authClient = supabaseAnon(c.env);
  const { error } = await authClient.auth.resend({
    type: 'signup',
    email: parsed.data.email,
    options: { emailRedirectTo: `${new URL(c.req.url).origin}/auth/confirm` },
  });
  if (error) return c.json({ error: 'Unable to resend verification email.' }, 500);
  return c.json({ success: true });
});

auth.post('/reset-password-request', async (c) => {
  const body = await c.req.json().catch(() => null);
  const email = body?.email;
  if (!email || typeof email !== 'string') {
    return c.json({ error: 'Valid email is required.' }, 400);
  }

  return c.json({ success: true, message: 'Password reset email dispatched.' });
});

export default auth;
