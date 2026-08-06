# AEVIV coaching platform

AEVIV is being shaped into an AI-assisted fitness and nutrition coaching
platform for coaches and clients.

The current product direction ignores the movement-analysis prototype. The
active platform focus is:

1. Exercise-video library powered by an external exercise API.
2. Coach-reviewed program builder.
3. Client workouts with video demos, sets, reps, RIR and substitutions.
4. Wearable-connected adaptive macros based on yesterday's expenditure.
5. Meal-photo macro estimation with client confirmation.
6. Weekly check-in summaries and human-review flags.
7. Lead assistant and content studio for coaches.

Authentication and data storage now use Supabase Auth, Supabase PostgreSQL and
Supabase Storage. Movement Lab code remains in the repository for now but is not
exposed in navigation or product routes.

## Current platform slice

- `/api/exercises` returns normalized exercise records with `video` or `gif`
  media.
- `/api/programs` lets coaches create and list draft programs from selected
  exercise media, or assign them to attached clients.
- `/api/programs/client/today` returns the latest assigned program for a client.
- Clients see forms first, wait after submission, and only get portal access
  after a coach assigns a plan.
- Coaches choose the client goal type: fat loss, maintenance, or muscle gain.
- Clients can confirm daily exercise completion.
- The coach dashboard includes an exercise search library and program builder.
- The client dashboard shows assigned workout media only after the coach opens
  the portal with a prepared plan.

Seed data uses Wikimedia Commons WebM exercise demos so the MVP renders actual
playable video while the production exercise provider is still being chosen.

## Commands

```bash
npm install
npm test
npm run build
```

## Supabase setup

Apply the SQL migration in `supabase/migrations/0001_initial.sql` to a Supabase
project before running the app against real data. The migration creates the
PostgreSQL tables, Row Level Security policies, seed form/exercise data, and the
private `meal-photos` storage bucket.

For local development, copy `.dev.vars.example` to `.dev.vars` and set:

```bash
SUPABASE_URL=...
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

For Cloudflare Workers, add the same values as Worker vars/secrets. Never commit
real Supabase keys.

See `VALIDATION.md` for the exact automated evidence and the device/video checks
that cannot honestly be certified in a headless build environment.
