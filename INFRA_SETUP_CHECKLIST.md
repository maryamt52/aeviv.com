# AEVIV infrastructure setup checklist

Last updated: 2026-08-22

## Current access status

Codex can currently read and edit the local codebase.

GitHub:

- Local repo is synced from `https://github.com/maryamt52/aeviv.com.git`.
- GitHub app access observed earlier was read-only for `maryamt52/aeviv.com`.
- Local push may still work if this machine has separate Git credentials, but
  that has not been tested.

Supabase:

- Connector is available.
- Visible projects:
  - `ofieemyesmaisvqxjxvg` / `Innovation Agent`
  - `hvlrmdufjzwscfwpcvcw` / `Agent core`
- Neither visible project has the AEVIV schema.
- No visible project currently looks like the AEVIV app database.

Cloudflare:

- Connector is available for account `9c7b6ce0087bdb028be7f58e8dbebc8f`.
- Visible Workers do not include `aeviv`.
- `aeviv.com` zone was not found in this Cloudflare account.

## Required Supabase setup

AEVIV needs a Supabase project dedicated to this app.

Required project values:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- Project ref / project id

Required database work:

1. Apply migrations:
   - `supabase/migrations/0001_initial.sql`
   - `supabase/migrations/0002_harden_app_users_rls.sql`
2. Confirm these tables exist:
   - `app_users`
   - `client_profiles`
   - `coach_profiles`
   - `coach_client_relationships`
   - `client_invitations`
   - `form_templates`
   - `client_form_assignments`
   - `client_form_submissions`
   - `exercises`
   - `programs`
   - `program_days`
   - `program_exercises`
   - `workout_completions`
   - `nutrition_logs`
   - `client_activity_events`
   - `audit_logs`
3. Confirm Storage bucket exists:
   - `meal-photos`
4. Confirm RLS policies are enabled and pass advisor checks.
5. Create Coach Mary as a real Supabase Auth user.
6. Insert or confirm the matching `app_users` row with role `coach`.

## Required Cloudflare setup

AEVIV needs a Cloudflare Worker target and domain.

Required Cloudflare values:

- Cloudflare account that owns the production deployment
- Zone containing `aeviv.com`
- Worker name, expected by repo config as `aeviv`

Required Worker secrets/vars:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY` if invitation emails should send
- `APP_ENV=production`

Required deployment work:

1. Confirm `aeviv.com` and `www.aeviv.com` are in the right Cloudflare account.
2. Confirm `wrangler.jsonc` routes match the actual zone.
3. Add Worker secrets.
4. Run build.
5. Deploy Worker.
6. Test:
   - `/api/health`
   - `/login`
   - coach login
   - invite creation
   - client signup
   - client login
   - client dashboard refresh

## Required email setup

Invitation email uses Resend.

Required values:

- `RESEND_API_KEY`
- Verified sender domain for `aeviv.com`

Expected sender behavior:

- Primary sender: `Coach Mary <coach@aeviv.com>`
- Fallback sender: `Coach Mary <onboarding@resend.dev>`

Before production, confirm:

- DNS records for Resend are verified.
- Invitation emails do not land in spam.
- The fallback sender is acceptable only for staging/testing.

## Safe next step

Do not deploy or apply migrations to the visible Supabase/Cloudflare resources
until Mary confirms which project/account owns AEVIV.

The next safe technical step is local:

1. Keep improving the client onboarding flow locally.
2. Add tests for the auth/invite path.
3. Prepare a clean git commit or PR once GitHub write access is confirmed.

