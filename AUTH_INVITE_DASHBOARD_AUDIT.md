# Auth, invitation, and client dashboard audit

Last updated: 2026-08-22

Source reviewed: public GitHub repo `maryamt52/aeviv.com`.

## Summary

The client invitation and dashboard flow is not production-ready and is likely
broken for real clients.

The intended flow is:

1. Coach creates an invitation.
2. Client opens `/signup?invite=...`.
3. Client creates a Supabase account.
4. The app validates and consumes the invitation.
5. The app creates `app_users`, `client_profiles`, and
   `coach_client_relationships` rows.
6. Client verifies email or gets an active session.
7. Client logs in.
8. `/api/auth/me` returns the client user.
9. `/dashboard` renders `ClientDashboardPage`.

The current code does not complete this chain.

## Local patch status

The local workspace now includes a first-pass fix for the highest-risk breaks:

- Invitation creation now stores a SHA-256 token hash.
- Duplicate top-level auth/invitation routes were removed from `server/index.ts`
  so the real route modules handle the requests.
- `requireAuth` now fails closed with `401` instead of silently treating missing
  or invalid auth as Coach Mary.
- The hardcoded Coach Mary login is limited to localhost development.
- `/api/auth/me` now uses real auth middleware.
- `/api/auth/confirm` and `/api/auth/resend-verification` now exist.
- Client signup now creates the app profile, client profile, coach-client
  relationship, consumes the invitation, and assigns the default PAR-Q form.

Remaining work still requires a real Supabase project and Cloudflare Worker
target to be selected before applying migrations, setting secrets, and testing
against deployed infrastructure.

## Findings

### 1. Invitation creation stores the raw token as `token_hash`

In `server/routes/coach.ts`, invitation creation generates a token and inserts:

```ts
token_hash: token
```

In `server/routes/auth.ts`, signup validates the invitation by hashing the
incoming token with SHA-256 and querying:

```ts
.eq('token_hash', invitationHash)
```

Because creation stores raw token but signup searches for hashed token, client
signup with a generated invite link will not find the invitation.

Impact: clients get an invalid/unrecognized invitation error.

Fix: hash the token before inserting it during invitation creation.

### 2. Signup does not create application profile rows

`server/routes/auth.ts` calls `supabase.auth.signUp(...)`, then returns
`requiresVerification: true`.

It does not create:

- `public.app_users`
- `public.client_profiles`
- `public.coach_client_relationships`
- invitation consumption fields
- initial form assignments

The database migration also does not define an auth trigger that automatically
creates these rows.

Impact: even if Supabase creates the auth user, the app may not know the user's
role, coach relationship, profile, or required forms.

Fix: after successful Supabase signup, use the service role on the server to
insert the required app rows in one controlled flow.

### 3. Email confirmation endpoints are missing

Frontend calls:

- `POST /api/auth/confirm`
- `POST /api/auth/resend-verification`

But `server/routes/auth.ts` currently exports only signup, login, logout, me,
and reset-password-request. The confirm/resend routes are not implemented.

Impact: email confirmation page fails, and resend verification cannot work.

Fix: implement confirm/resend routes or simplify MVP by allowing login after
signup while email confirmation is deferred.

### 4. `/api/auth/me` does not support real Supabase sessions

`server/routes/auth.ts` has `GET /api/auth/me`, but it only recognizes the
hardcoded `coach-mary-session-token`.

It does not validate a real Supabase access token from the cookie.

Impact: real clients may log in successfully, but page refresh or app boot will
return unauthenticated.

Fix: make `/api/auth/me` use `requireAuth` or the same Supabase token validation
logic used elsewhere.

### 5. `requireAuth` fails open as Coach Mary

`server/auth/middleware.ts` treats missing, invalid, or failed auth as Coach Mary:

```ts
if (!accessToken || accessToken === 'coach-mary-session-token' || accessToken.includes('coach')) {
  c.set('user', Coach Mary)
  return next()
}
```

It also falls back to Coach Mary when Supabase token validation fails.

Impact: this is a critical security problem and can make debugging impossible,
because unauthenticated requests behave as coach requests.

Fix: missing/invalid auth must return `401`. Only a real development-only
mock auth path should be allowed, and never in production.

### 6. Hardcoded coach login exists in multiple places

Hardcoded coach login appears in:

- `server/index.ts`
- `server/routes/auth.ts`
- `server/auth/middleware.ts`

Impact: production security risk and duplicated auth behavior.

Fix: remove hardcoded login or guard it behind a strict local development flag.

### 7. Client dashboard still uses mock workout and nutrition data

`ClientDashboardPage.tsx` has local mock workout calendar data and static macro
cards. It does not appear to read assigned programs or nutrition logs from the
existing backend.

Impact: even if the client reaches the dashboard, they are not seeing their real
assigned plan or nutrition history.

Fix: connect the page to:

- `GET /api/programs/client/today`
- `POST /api/programs/client/completions`
- `GET /api/client-records/nutrition`
- `POST /api/client-records/nutrition`

### 8. Movement tab is still visible in the client dashboard

`ClientDashboardPage.tsx` includes a Movement Lab nav item.

Impact: product scope is confusing while movement is intentionally paused.

Fix: remove/hide that tab for the MVP.

## Recommended next work

The next engineering phase should be:

`Phase 2: Secure auth and invitations`

Do this before redesign, YMove integration, nutrition improvements, or wearable
planning.

Minimum fix order:

1. Sync the GitHub source locally.
2. Remove fail-open Coach Mary behavior from `requireAuth`.
3. Implement real `/api/auth/me`.
4. Fix invitation hashing.
5. Complete signup profile creation:
   - `app_users`
   - `client_profiles`
   - `coach_client_relationships`
   - invitation `consumed_at` / `consumed_by_user_id`
   - required form assignment if desired
6. Decide email verification behavior for MVP:
   - Either implement `/api/auth/confirm` and `/api/auth/resend-verification`
   - Or temporarily remove the confirm UI and allow login after signup
7. Test the full path:
   - coach login
   - create invite
   - client signup
   - client login
   - client dashboard route
   - client sees empty real dashboard state
8. Only then connect real workouts and nutrition UI.

## MVP acceptance test

This phase is done when:

- Invalid requests to protected APIs return `401`, not Coach Mary.
- Coach Mary can create an invite.
- The invite link can be opened once.
- The client can sign up from that invite.
- The invitation cannot be reused.
- The client has an `app_users` row with role `client`.
- The client has a `client_profiles` row.
- Coach Mary has an active relationship to that client.
- The client can log in.
- Refreshing `/dashboard` keeps the client authenticated.
- `/dashboard` renders the client dashboard, not coach dashboard.
