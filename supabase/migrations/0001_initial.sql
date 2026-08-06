create extension if not exists pgcrypto;

create table public.app_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('client', 'coach', 'admin')),
  email_verified_at timestamptz,
  terms_accepted_at timestamptz not null,
  privacy_consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.coach_profiles (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  bio text,
  specialties jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.client_profiles (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  date_of_birth date,
  timezone text not null default 'UTC',
  goals text,
  emergency_contact jsonb,
  medical_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.coach_client_relationships (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid not null references public.app_users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'paused', 'ended')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index coach_client_coach_idx on public.coach_client_relationships(coach_id);
create index coach_client_client_idx on public.coach_client_relationships(client_id);
create unique index coach_client_active_pair_unique
  on public.coach_client_relationships(coach_id, client_id)
  where status = 'active';

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text,
  source text,
  status text not null default 'new' check (status in ('new', 'contacted', 'converted', 'lost')),
  assigned_coach_id uuid references public.app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  converted_user_id uuid references public.app_users(id) on delete set null
);

create table public.client_invitations (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.app_users(id) on delete cascade,
  email text,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  consumed_at timestamptz,
  consumed_by_user_id uuid references public.app_users(id) on delete set null
);
create index client_invitations_coach_idx on public.client_invitations(coach_id);

create table public.form_templates (
  id text primary key,
  coach_id uuid references public.app_users(id) on delete cascade,
  title text not null,
  description text not null,
  fields jsonb not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index form_templates_coach_idx on public.form_templates(coach_id);

create table public.client_form_assignments (
  id uuid primary key default gen_random_uuid(),
  template_id text not null references public.form_templates(id) on delete restrict,
  coach_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid not null references public.app_users(id) on delete cascade,
  status text not null default 'assigned' check (status in ('assigned', 'submitted', 'reviewed', 'archived')),
  assigned_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz
);
create index client_form_assignments_coach_idx on public.client_form_assignments(coach_id);
create index client_form_assignments_client_idx on public.client_form_assignments(client_id);
create unique index client_form_assignments_open_unique
  on public.client_form_assignments(template_id, client_id)
  where status in ('assigned', 'submitted');

create table public.client_form_submissions (
  id uuid primary key default gen_random_uuid(),
  template_id text not null references public.form_templates(id) on delete restrict,
  client_id uuid not null references public.app_users(id) on delete cascade,
  answers jsonb not null,
  flagged_for_review boolean not null default false,
  submitted_at timestamptz not null default now()
);
create index client_form_submissions_client_idx on public.client_form_submissions(client_id);
create index client_form_submissions_template_idx on public.client_form_submissions(template_id);

create table public.exercises (
  id text primary key,
  provider text not null,
  provider_exercise_id text,
  name text not null,
  body_part text not null,
  target_muscle text not null,
  equipment text not null,
  difficulty text,
  instructions jsonb not null,
  media_type text not null check (media_type in ('video', 'gif')),
  media_url text not null,
  thumbnail_url text,
  attribution text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index exercises_name_idx on public.exercises(name);
create index exercises_target_idx on public.exercises(target_muscle);
create unique index exercises_provider_unique on public.exercises(provider, provider_exercise_id);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.app_users(id) on delete cascade,
  client_id uuid references public.app_users(id) on delete set null,
  title text not null,
  goal text not null,
  goal_category text check (goal_category in ('fat_loss', 'maintenance', 'muscle_gain')),
  status text not null default 'draft' check (status in ('draft', 'assigned', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index programs_coach_idx on public.programs(coach_id);
create index programs_client_idx on public.programs(client_id);

create table public.program_days (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id) on delete cascade,
  day_number integer not null,
  title text not null,
  created_at timestamptz not null default now()
);
create index program_days_program_idx on public.program_days(program_id);

create table public.program_exercises (
  id uuid primary key default gen_random_uuid(),
  program_day_id uuid not null references public.program_days(id) on delete cascade,
  exercise_id text not null references public.exercises(id) on delete restrict,
  position integer not null,
  sets integer not null,
  reps text not null,
  rir integer,
  rest_seconds integer,
  notes text,
  created_at timestamptz not null default now()
);
create index program_exercises_day_idx on public.program_exercises(program_day_id);
create index program_exercises_exercise_idx on public.program_exercises(exercise_id);

create table public.workout_completions (
  id uuid primary key default gen_random_uuid(),
  program_exercise_id uuid not null references public.program_exercises(id) on delete cascade,
  client_id uuid not null references public.app_users(id) on delete cascade,
  completed_for_date date not null,
  completed_at timestamptz not null default now(),
  unique(program_exercise_id, client_id, completed_for_date)
);
create index workout_completions_client_idx on public.workout_completions(client_id);

create table public.client_activity_events (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.app_users(id) on delete cascade,
  coach_id uuid references public.app_users(id) on delete set null,
  event_type text not null check (
    event_type in ('form_submitted', 'program_assigned', 'exercise_completed', 'nutrition_logged', 'macro_updated')
  ),
  source_id text,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
create index client_activity_events_client_idx on public.client_activity_events(client_id);
create index client_activity_events_coach_idx on public.client_activity_events(coach_id);
create index client_activity_events_type_idx on public.client_activity_events(event_type);

create table public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.app_users(id) on delete cascade,
  logged_for_date date not null,
  source text not null check (source in ('manual', 'meal_photo', 'coach')),
  meal_name text not null,
  calories integer not null,
  protein_grams integer not null,
  carb_grams integer not null,
  fat_grams integer not null,
  confidence integer,
  raw_estimate jsonb,
  created_at timestamptz not null default now()
);
create index nutrition_logs_client_idx on public.nutrition_logs(client_id);
create index nutrition_logs_date_idx on public.nutrition_logs(logged_for_date);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.app_users(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  metadata jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_actor_idx on public.audit_logs(actor_user_id);
create index audit_logs_action_idx on public.audit_logs(action);

create or replace function public.user_role(user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.app_users where id = user_id and deleted_at is null
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.user_role((select auth.uid())) = 'admin', false)
$$;

create or replace function public.is_coach_for_client(coach uuid, client uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.coach_client_relationships
    where coach_id = coach
      and client_id = client
      and status = 'active'
  )
$$;

create or replace function public.current_user_is_coach_for(client uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_coach_for_client((select auth.uid()), client)
$$;

alter table public.app_users enable row level security;
alter table public.coach_profiles enable row level security;
alter table public.client_profiles enable row level security;
alter table public.coach_client_relationships enable row level security;
alter table public.leads enable row level security;
alter table public.client_invitations enable row level security;
alter table public.form_templates enable row level security;
alter table public.client_form_assignments enable row level security;
alter table public.client_form_submissions enable row level security;
alter table public.exercises enable row level security;
alter table public.programs enable row level security;
alter table public.program_days enable row level security;
alter table public.program_exercises enable row level security;
alter table public.workout_completions enable row level security;
alter table public.client_activity_events enable row level security;
alter table public.nutrition_logs enable row level security;
alter table public.audit_logs enable row level security;

create policy app_users_select on public.app_users for select to authenticated
  using ((select auth.uid()) = id or public.current_user_is_coach_for(id) or public.is_admin());
create policy app_users_insert_own on public.app_users for insert to authenticated
  with check ((select auth.uid()) = id);
create policy app_users_update_own on public.app_users for update to authenticated
  using ((select auth.uid()) = id or public.is_admin())
  with check ((select auth.uid()) = id or public.is_admin());

create policy coach_profiles_access on public.coach_profiles for all to authenticated
  using ((select auth.uid()) = user_id or public.is_admin())
  with check ((select auth.uid()) = user_id or public.is_admin());

create policy client_profiles_access on public.client_profiles for select to authenticated
  using ((select auth.uid()) = user_id or public.current_user_is_coach_for(user_id) or public.is_admin());
create policy client_profiles_update_own on public.client_profiles for update to authenticated
  using ((select auth.uid()) = user_id or public.current_user_is_coach_for(user_id) or public.is_admin())
  with check ((select auth.uid()) = user_id or public.current_user_is_coach_for(user_id) or public.is_admin());
create policy client_profiles_insert_own on public.client_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id or public.is_admin());

create policy relationships_select on public.coach_client_relationships for select to authenticated
  using ((select auth.uid()) in (coach_id, client_id) or public.is_admin());
create policy relationships_insert_coach on public.coach_client_relationships for insert to authenticated
  with check ((select auth.uid()) = coach_id or public.is_admin());
create policy relationships_update_coach on public.coach_client_relationships for update to authenticated
  using ((select auth.uid()) = coach_id or public.is_admin())
  with check ((select auth.uid()) = coach_id or public.is_admin());

create policy leads_coach_access on public.leads for all to authenticated
  using (assigned_coach_id = (select auth.uid()) or public.is_admin())
  with check (assigned_coach_id = (select auth.uid()) or public.is_admin());

create policy invitations_coach_access on public.client_invitations for all to authenticated
  using (coach_id = (select auth.uid()) or public.is_admin())
  with check (coach_id = (select auth.uid()) or public.is_admin());

create policy form_templates_select on public.form_templates for select to authenticated
  using (coach_id is null or coach_id = (select auth.uid()) or public.is_admin());
create policy form_templates_write on public.form_templates for all to authenticated
  using (coach_id = (select auth.uid()) or public.is_admin())
  with check (coach_id = (select auth.uid()) or public.is_admin());

create policy form_assignments_select on public.client_form_assignments for select to authenticated
  using (client_id = (select auth.uid()) or coach_id = (select auth.uid()) or public.is_admin());
create policy form_assignments_write_coach on public.client_form_assignments for insert to authenticated
  with check (coach_id = (select auth.uid()) or public.is_admin());
create policy form_assignments_update_related on public.client_form_assignments for update to authenticated
  using (client_id = (select auth.uid()) or coach_id = (select auth.uid()) or public.is_admin())
  with check (client_id = (select auth.uid()) or coach_id = (select auth.uid()) or public.is_admin());

create policy form_submissions_select on public.client_form_submissions for select to authenticated
  using (client_id = (select auth.uid()) or public.current_user_is_coach_for(client_id) or public.is_admin());
create policy form_submissions_insert_client on public.client_form_submissions for insert to authenticated
  with check (client_id = (select auth.uid()) or public.is_admin());

create policy exercises_read on public.exercises for select to authenticated using (true);
create policy exercises_write_staff on public.exercises for all to authenticated
  using (public.user_role((select auth.uid())) in ('coach', 'admin'))
  with check (public.user_role((select auth.uid())) in ('coach', 'admin'));

create policy programs_access on public.programs for select to authenticated
  using (coach_id = (select auth.uid()) or client_id = (select auth.uid()) or public.is_admin());
create policy programs_write_coach on public.programs for all to authenticated
  using (coach_id = (select auth.uid()) or public.is_admin())
  with check (coach_id = (select auth.uid()) or public.is_admin());

create policy program_days_access on public.program_days for select to authenticated
  using (exists (
    select 1 from public.programs
    where programs.id = program_days.program_id
      and (programs.coach_id = (select auth.uid()) or programs.client_id = (select auth.uid()) or public.is_admin())
  ));
create policy program_days_write_coach on public.program_days for all to authenticated
  using (exists (
    select 1 from public.programs
    where programs.id = program_days.program_id
      and (programs.coach_id = (select auth.uid()) or public.is_admin())
  ))
  with check (exists (
    select 1 from public.programs
    where programs.id = program_days.program_id
      and (programs.coach_id = (select auth.uid()) or public.is_admin())
  ));

create policy program_exercises_access on public.program_exercises for select to authenticated
  using (exists (
    select 1
    from public.program_days
    join public.programs on programs.id = program_days.program_id
    where program_days.id = program_exercises.program_day_id
      and (programs.coach_id = (select auth.uid()) or programs.client_id = (select auth.uid()) or public.is_admin())
  ));
create policy program_exercises_write_coach on public.program_exercises for all to authenticated
  using (exists (
    select 1
    from public.program_days
    join public.programs on programs.id = program_days.program_id
    where program_days.id = program_exercises.program_day_id
      and (programs.coach_id = (select auth.uid()) or public.is_admin())
  ))
  with check (exists (
    select 1
    from public.program_days
    join public.programs on programs.id = program_days.program_id
    where program_days.id = program_exercises.program_day_id
      and (programs.coach_id = (select auth.uid()) or public.is_admin())
  ));

create policy workout_completions_access on public.workout_completions for select to authenticated
  using (client_id = (select auth.uid()) or public.current_user_is_coach_for(client_id) or public.is_admin());
create policy workout_completions_insert_client on public.workout_completions for insert to authenticated
  with check (client_id = (select auth.uid()) or public.is_admin());

create policy activity_events_access on public.client_activity_events for select to authenticated
  using (client_id = (select auth.uid()) or public.current_user_is_coach_for(client_id) or public.is_admin());
create policy activity_events_insert_related on public.client_activity_events for insert to authenticated
  with check (client_id = (select auth.uid()) or coach_id = (select auth.uid()) or public.is_admin());

create policy nutrition_logs_access on public.nutrition_logs for select to authenticated
  using (client_id = (select auth.uid()) or public.current_user_is_coach_for(client_id) or public.is_admin());
create policy nutrition_logs_insert_related on public.nutrition_logs for insert to authenticated
  with check (client_id = (select auth.uid()) or public.current_user_is_coach_for(client_id) or public.is_admin());
create policy nutrition_logs_update_related on public.nutrition_logs for update to authenticated
  using (client_id = (select auth.uid()) or public.current_user_is_coach_for(client_id) or public.is_admin())
  with check (client_id = (select auth.uid()) or public.current_user_is_coach_for(client_id) or public.is_admin());

create policy audit_logs_admin_read on public.audit_logs for select to authenticated
  using (public.is_admin());
create policy audit_logs_insert_self on public.audit_logs for insert to authenticated
  with check (actor_user_id = (select auth.uid()) or public.is_admin());

insert into public.form_templates (id, coach_id, title, description, fields, status, created_at, updated_at)
values (
  'form_parq_default',
  null,
  'PAR-Q readiness form',
  'A safety screen clients must complete before their coach opens the training portal.',
  '[
    {"id":"heart_condition","label":"Has a doctor ever said you have a heart condition or should only do physical activity recommended by a doctor?","type":"yes_no","required":true,"reviewOnYes":true},
    {"id":"chest_pain_activity","label":"Do you feel pain in your chest when doing physical activity?","type":"yes_no","required":true,"reviewOnYes":true},
    {"id":"chest_pain_rest","label":"In the past month, have you had chest pain when not doing physical activity?","type":"yes_no","required":true,"reviewOnYes":true},
    {"id":"balance_consciousness","label":"Do you lose balance because of dizziness or ever lose consciousness?","type":"yes_no","required":true,"reviewOnYes":true},
    {"id":"bone_joint","label":"Do you have a bone or joint problem that could be made worse by activity?","type":"yes_no","required":true,"reviewOnYes":true},
    {"id":"blood_pressure_meds","label":"Is your doctor currently prescribing medication for blood pressure or a heart condition?","type":"yes_no","required":true,"reviewOnYes":true},
    {"id":"other_reason","label":"Do you know of any other reason why you should not do physical activity?","type":"yes_no","required":true,"reviewOnYes":true},
    {"id":"notes","label":"Anything else your coach should know before planning?","type":"textarea","required":false}
  ]'::jsonb,
  'active',
  now(),
  now()
)
on conflict (id) do update
set title = excluded.title,
    description = excluded.description,
    fields = excluded.fields,
    status = excluded.status,
    updated_at = now();

insert into public.exercises
  (id, provider, provider_exercise_id, name, body_part, target_muscle, equipment, difficulty, instructions, media_type, media_url, thumbnail_url, attribution)
values
  ('demo-bodyweight-squat', 'demo', 'bodyweight-squat', 'Bodyweight Squat', 'Lower body', 'Quadriceps', 'Bodyweight', 'beginner',
   '["Stand tall with feet about shoulder-width apart.","Sit hips back and down while keeping chest lifted.","Drive through mid-foot to stand tall."]'::jsonb,
   'video', 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Bodyweight_squat.webm', null, 'Wikimedia Commons'),
  ('demo-push-up', 'demo', 'push-up', 'Push-up', 'Upper body', 'Chest', 'Bodyweight', 'beginner',
   '["Start in a strong plank.","Lower chest toward the floor with elbows controlled.","Press away and finish tall through the shoulders."]'::jsonb,
   'video', 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Push-up.webm', null, 'Wikimedia Commons'),
  ('demo-dumbbell-row', 'demo', 'dumbbell-row', 'One-arm Dumbbell Row', 'Back', 'Lats', 'Dumbbell', 'beginner',
   '["Brace one hand on a bench or thigh.","Pull the dumbbell toward your hip.","Lower with control and keep torso quiet."]'::jsonb,
   'video', 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Dumbbell-row.webm', null, 'Wikimedia Commons')
on conflict (id) do update
set provider = excluded.provider,
    provider_exercise_id = excluded.provider_exercise_id,
    name = excluded.name,
    body_part = excluded.body_part,
    target_muscle = excluded.target_muscle,
    equipment = excluded.equipment,
    difficulty = excluded.difficulty,
    instructions = excluded.instructions,
    media_type = excluded.media_type,
    media_url = excluded.media_url,
    thumbnail_url = excluded.thumbnail_url,
    attribution = excluded.attribution,
    updated_at = now();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy meal_photos_read_related on storage.objects for select to authenticated
  using (
    bucket_id = 'meal-photos'
    and (
      owner = (select auth.uid())
      or public.current_user_is_coach_for(owner)
      or public.is_admin()
    )
  );
create policy meal_photos_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'meal-photos' and owner = (select auth.uid()));
create policy meal_photos_update_own on storage.objects for update to authenticated
  using (bucket_id = 'meal-photos' and owner = (select auth.uid()))
  with check (bucket_id = 'meal-photos' and owner = (select auth.uid()));