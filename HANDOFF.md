# AEVIV handoff

Last updated: 2026-08-22

## Product direction

AEVIV is intended to become a private coach-and-client web app for Coach Mary.
The active product is fitness, nutrition, client management, and coaching
workflow. Movement analysis is intentionally out of scope for now.

The core idea is a branded web app where:

- Coach Mary invites clients.
- Clients create accounts only through invitation links.
- Clients complete intake and check-in forms.
- Coach Mary manages active and archived clients.
- Coach Mary assigns workout programs with exercise demos, sets, reps, rest,
  RIR, and completion tracking.
- Clients view their workout calendar and assigned exercise media.
- Clients log nutrition and macro data.
- Coach Mary reviews client activity, nutrition history, form submissions,
  and adherence.
- Later, wearable data can inform activity, expenditure, recovery, and adaptive
  macro targets.

The project should feel closer to a branded Trainerize / TrueCoach-style client
portal than a generic marketing website.

## Current repository source

This handoff was prepared from the public GitHub repository:

https://github.com/maryamt52/aeviv.com

The local workspace at the time of writing was empty except for `.git`, and the
current GitHub access available to Codex was read-only. The GitHub repository
itself contains the actual app source.

## Current tech stack

- Frontend: React 19, Vite, TypeScript, React Router
- Backend: Hono running on Cloudflare Workers
- Hosting/deploy: Cloudflare Workers with static assets from `dist`
- Database/auth/storage: Supabase Auth, Supabase PostgreSQL, Supabase Storage
- Email: Resend for client invitation emails
- Validation/tests: Vitest plus TypeScript/build scripts

Important files in the GitHub repo:

- `README.md`: product direction and setup notes
- `VALIDATION.md`: movement validation history, not current product focus
- `wrangler.jsonc`: Cloudflare Worker and custom domain config
- `server/index.ts`: main Hono Worker app
- `server/routes/*`: API routes
- `supabase/migrations/*`: database schema and RLS migrations
- `src/pages/CoachDashboardPage.tsx`: coach dashboard UI
- `src/pages/ClientDashboardPage.tsx`: client dashboard UI
- `src/pages/SignupPage.tsx`: invitation-based client signup

## Product scope now

### In scope

- Coach dashboard
- Client dashboard
- Client invitations
- Client signup/login
- Intake and check-in forms
- Exercise library and workout assignment
- Nutrition logging and macro targets
- Client activity timeline
- Coach/client messaging or email notification
- Design cleanup and brand alignment
- Production security hardening

### Out of scope for now

- Movement analysis
- Pose detection
- Biomechanics validation
- Clinical/device validation for movement
- Live camera analysis

Movement code exists in the repository, but it should not drive near-term
planning.

## What already exists

### Authentication and onboarding

- Client signup is intended to be invitation-only.
- `SignupPage.tsx` checks for an `invite` token in the URL.
- Signup collects first name, last name, phone, email, password, terms, and
  privacy consent.
- There are Supabase-backed auth routes in `server/routes/auth.ts`.
- There is also a direct hardcoded coach login path in `server/index.ts`.

Status: started, not production-ready.

Primary risks:

- Hardcoded coach login/password must be removed or replaced before production.
- Invitation token storage currently appears simplified and needs review.
- Auth/session behavior should be tested end to end with real Supabase.

### Coach dashboard

`CoachDashboardPage.tsx` includes:

- Overview metrics
- Client roster
- Active and archived client tabs
- Invite client modal
- Workout Architect tab
- Nutrition Targets tab
- Messages tab

Some data is loaded from `/api/coach/clients`, but the UI also contains demo
fallback client data.

Status: visible MVP UI, partly mock/demo.

Primary risks:

- UI has lots of inline styles and emoji-based navigation.
- Visual design is not brand-polished.
- Some dashboard metrics appear hardcoded.
- Client actions such as archive/reactivate are local UI state only unless
  backed by API later.

### Client dashboard

`ClientDashboardPage.tsx` includes:

- Workout calendar
- Workout detail table
- Exercise demo thumbnails
- Nutrition and macro target cards
- Coach chat form

The workout calendar currently uses local mock workout data. Nutrition targets
are shown as static values.

Status: visible MVP UI, mostly mock/static.

Primary risks:

- Needs real assigned program data from `/api/programs/client/today`.
- Nutrition needs real read/write UI against `/api/client-records/nutrition`.
- Chat endpoint referenced by the UI may not exist as implemented.
- Movement tab should be hidden while movement is out of scope.

### Workout and exercise backend

Existing backend routes include:

- `/api/exercises`
- `/api/programs`
- `/api/programs/client/today`
- completion tracking for assigned exercises

The database has exercise, program, program day, program exercise, and workout
completion tables.

Status: backend foundation exists.

Primary risks:

- Current exercise source is not fully integrated with a paid provider.
- Seed data uses demo exercise media.
- Program builder UI may not fully use the backend shape yet.

### Nutrition backend

`server/routes/clientRecords.ts` includes:

- `GET /api/client-records/nutrition`
- `POST /api/client-records/nutrition`
- nutrition logs with calories, protein, carbs, fat, source, confidence, and
  raw estimates

The database has a `nutrition_logs` table and activity events for
`nutrition_logged`.

Status: backend foundation exists; frontend is not complete.

Primary risks:

- No real food database or nutrition provider integration yet.
- No meal photo macro estimation wired yet.
- No client-facing nutrition log history UI yet.
- No coach-facing nutrition review workflow yet.

### Forms and check-ins

Existing backend routes include:

- form templates
- form assignments
- client form submissions
- coach submission review listing

The database has form templates, assignments, and submissions.

Status: backend foundation exists.

Primary risks:

- Need confirm UI coverage for assigning/reviewing forms.
- Need decide which intake/check-in templates are required for MVP.
- Need review flagged-for-review logic.

### Email invitations

Client invitations use Resend when `RESEND_API_KEY` is present. The code tries
`coach@aeviv.com` first and falls back to `onboarding@resend.dev`.

Status: partially implemented.

Primary risks:

- Resend domain verification must be completed for branded sending.
- Invitation persistence and token hashing need review.
- Duplicate invitation logic exists in `server/index.ts` and
  `server/routes/coach.ts`; this should be consolidated.

## External provider candidates

### Exercise and nutrition provider

The likely remembered provider is YMove / Your Move:

https://ymove.app/exercise-api/docs

Why it fits the remembered product direction:

- Exercise library with video demos
- Workout/program generation endpoints
- Nutrition and food logging endpoints
- Food photo logging
- Recipes and meal plans
- Posture/form analysis endpoints that could matter later, but are out of
  scope for now

The current repo has a visible string in the client dashboard:

`YMove Video API Verified`

The backend also has a normalizer for ExerciseDB-style data:

`server/exerciseProvider.ts`

Decision needed:

- Use YMove as the primary exercise/nutrition API, or choose another provider.
- Confirm pricing, rate limits, allowed caching, media URL rules, and production
  terms before wiring it deeply into the app.

### Wearables provider

Wearable support is not implemented yet. Later candidates include:

- Terra API for aggregated wearable integrations
- Direct integrations such as Fitbit, Garmin, Oura, WHOOP, Strava
- Apple Health / Health Connect through mobile SDKs if a mobile app is added

Decision needed:

- For web-only MVP, postpone wearables.
- If wearable support becomes important, start with an aggregator such as Terra
  rather than separate vendor integrations.

## Security and production risks

Highest priority risks:

- Remove hardcoded coach credentials from `server/index.ts`.
- Ensure service role keys never reach frontend code.
- Confirm Supabase RLS policies cover all user data tables.
- Confirm invitation token hashing, expiry, and consumption behavior.
- Consolidate duplicate invite/login logic.
- Verify auth cookies in Cloudflare Worker production.
- Ensure client data access cannot be guessed by changing `clientId`.
- Remove or hide movement routes/tabs while movement is out of scope.
- Replace demo/fallback data with explicit empty states or seeded demo mode.

## Design debt

The current UI is functional but not polished. Known issues:

- Heavy inline styles in dashboard pages
- Teal/green/slate palette may not match the AEVIV brand
- Emoji icons make the dashboard feel less premium
- Some cards and layouts feel like a quick prototype
- Client dashboard is visually and structurally separate from the coach
  dashboard, with inconsistent styling
- Nutrition and workouts need clearer, calmer hierarchy

Brand direction to revisit:

- Possible black plus one brand accent color
- Use actual AEVIV logo/colors once available
- Replace emojis with a proper icon set
- Create shared layout components for sidebar, topbar, cards, tables, buttons,
  badges, forms, and empty states

## Recommended roadmap

### Phase 0: Sync and run locally

Goal: make sure the actual GitHub app is present locally and can run.

Tasks:

- Clone or pull `maryamt52/aeviv.com` into the local workspace.
- Install dependencies.
- Create `.dev.vars` from `.dev.vars.example`.
- Connect a real Supabase project or use a local/staging project.
- Run `npm test`, `npm run typecheck`, and `npm run build`.
- Start the dev server and inspect coach/client screens.

Risk: medium. The local workspace was empty, so first sync may reveal missing
secrets, migration drift, or build issues.

### Phase 1: Define MVP and hide non-MVP surface

Goal: make the app coherent before adding more integrations.

Tasks:

- Remove/hide Movement Lab from client navigation.
- Decide MVP tabs for coach and client.
- Replace mock-only areas with real empty states.
- Document the MVP user flow from invite to assigned plan.

Risk: low. Mostly product cleanup and UI routing.

### Phase 2: Secure auth and invitations

Goal: make onboarding safe enough for real client testing.

Tasks:

- Remove hardcoded coach login/password.
- Use Supabase Auth for coach and client login.
- Consolidate invitation creation into one route.
- Store only hashed invitation tokens.
- Enforce 48-hour expiry and one-time consumption.
- Verify auth cookie/session behavior in production.
- Add clear errors for expired/invalid invites.

Risk: high. This touches user access and private client data.

### Phase 3: Supabase data model verification

Goal: confirm the database is ready for real client records.

Tasks:

- Apply migrations to a staging Supabase project.
- Run Supabase advisors if available.
- Review RLS policies for every public table.
- Confirm coach can only access attached clients.
- Confirm client can only access their own records.
- Confirm service role is only used server-side.
- Add seed data only for local/staging, not production.

Risk: high. Health, fitness, and nutrition data is sensitive.

### Phase 4: Real client roster and forms

Goal: let Coach Mary invite and manage real clients.

Tasks:

- Build real active/archived client APIs.
- Persist archive/reactivate actions.
- Connect form template assignment UI.
- Connect client required forms UI.
- Connect coach review UI for submitted forms.
- Add useful intake and check-in templates.

Risk: medium. Mostly CRUD and permissions.

### Phase 5: Workout builder and exercise provider

Goal: build and assign real programs with real exercise media.

Tasks:

- Decide provider: likely YMove if pricing and terms fit.
- Add server-side provider client.
- Keep API keys server-only.
- Import/cache exercise metadata where allowed.
- Build exercise search UI against real provider/database.
- Build program creation UI using selected exercises.
- Show assigned programs in the client calendar.
- Track exercise completion per client and date.

Risk: medium-high. Provider terms, media licensing, API limits, and caching
rules matter.

### Phase 6: Nutrition MVP

Goal: make nutrition useful before making it fancy.

Tasks:

- Build client nutrition logging UI for manual meals.
- Show daily macro targets and consumed totals.
- Show coach nutrition history per client.
- Add coach-created macro targets.
- Add meal photo logging only after provider decision.
- Store raw provider estimates separately from confirmed client values.

Risk: medium. Nutrition data must be clear, editable, and not overclaim
accuracy.

### Phase 7: Visual redesign

Goal: make the app feel like AEVIV, not a prototype.

Tasks:

- Define brand tokens: colors, type, spacing, radius, shadows.
- Replace inline styles with shared CSS/components.
- Replace emoji nav with an icon system.
- Redesign coach dashboard first.
- Redesign client dashboard second.
- Test mobile layouts for client usage.
- Keep the UI app-first, not marketing-first.

Risk: medium. Design work can sprawl unless MVP screens are locked.

### Phase 8: Wearables later

Goal: connect wearable data after workouts and nutrition are stable.

Tasks:

- Decide web-only vs mobile-app path.
- Evaluate Terra or similar aggregator.
- Decide which metrics matter: steps, active calories, sleep, HRV, weight.
- Add `wearable_connections` and `daily_activity_summary` tables.
- Build consent and disconnect flows.
- Use wearable data to inform, not automatically override, coach decisions.

Risk: high. Wearables involve privacy, consent, vendor limitations, and mobile
platform constraints.

## Immediate next actions

Recommended next sequence:

1. Sync the GitHub repository into the local workspace.
2. Run the app locally and capture what currently works.
3. Remove or hide movement UI from navigation.
4. Remove hardcoded coach login and replace with secure Supabase auth.
5. Make client invite/signup work end to end in staging.
6. Connect coach and client dashboards to real data.
7. Decide whether YMove is the provider before building more exercise/nutrition
   UI.

## Open decisions for Mary

- Should YMove be the official provider for both exercise and nutrition?
- Should AEVIV start web-only, or eventually become a mobile app too?
- What is the exact brand palette and logo treatment?
- What must a client be able to do on day one?
- What must Coach Mary be able to do on day one?
- Is nutrition logging manual-first, photo-first, or both?
- Should clients see macro targets only, or meal recommendations too?
- Which client data should be visible in a coach command center?

## Definition of MVP done

The first usable MVP is done when:

- Coach Mary can log in securely.
- Coach Mary can invite a client.
- A client can create an account from the invite link.
- The client can complete required forms.
- Coach Mary can view submitted forms.
- Coach Mary can assign a workout plan.
- The client can view workouts with exercise demos and mark completion.
- The client can log nutrition manually.
- Coach Mary can review nutrition history.
- No hardcoded production credentials remain.
- No movement UI is visible.
- The app builds and deploys to Cloudflare successfully.

