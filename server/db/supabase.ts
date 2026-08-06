import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Env } from '../types';

export type AppRole = 'client' | 'coach' | 'admin';

export interface AppUserRow {
  id: string;
  email: string;
  full_name: string;
  role: AppRole;
  email_verified_at: string | null;
  terms_accepted_at: string;
  privacy_consent_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ClientInvitationRow {
  id: string;
  coach_id: string;
  email: string | null;
  token_hash: string;
  expires_at: string;
  created_at: string;
  consumed_at: string | null;
  consumed_by_user_id: string | null;
}

export interface FormTemplateRow {
  id: string;
  coach_id: string | null;
  title: string;
  description: string;
  fields: unknown;
  status: 'active' | 'archived';
  created_at: string;
  updated_at: string;
}

export interface ExerciseRow {
  id: string;
  provider: string;
  provider_exercise_id: string | null;
  name: string;
  body_part: string;
  target_muscle: string;
  equipment: string;
  difficulty: string | null;
  instructions: unknown;
  media_type: 'video' | 'gif';
  media_url: string;
  thumbnail_url: string | null;
  attribution: string | null;
  created_at: string;
  updated_at: string;
}

export function supabaseService(env: Env): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { 'X-Client-Info': 'aeviv-worker-service' },
    },
  });
}

export function supabaseAnon(env: Env): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { 'X-Client-Info': 'aeviv-worker-auth' },
    },
  });
}

export function supabaseForUser(env: Env, accessToken: string): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'X-Client-Info': 'aeviv-worker-user',
      },
    },
  });
}

export function failSupabase(error: { message: string; code?: string } | null, fallback: string) {
  if (!error) return new Error(fallback);
  return new Error(error.code ? `${fallback}: ${error.code}` : `${fallback}: ${error.message}`);
}

export function parseJsonValue<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value !== 'string') return value as T;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
