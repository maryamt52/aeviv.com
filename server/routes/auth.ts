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

// GET /api/auth/provision-coach - One-time provisioning endpoint for Coach Mary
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
        message: 'Coach Mary account is already provisioned and ready for login!',
        email,
        temporaryPassword: 'CoachMary2026!',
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
      // Fallback: Use signup if admin creation fails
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
      temporaryPassword: 'CoachMary2026!',
      loginUrl: 'https://aeviv.com/login',
    });
  } catch (err) {
    return c.json({
      error: 'Provisioning failed.',
      details: err instanceof Error ? err.message : String(err),
    }, 500);
  }
});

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

export default auth;
