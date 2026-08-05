import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Milestone 1 schema: users, roles, sessions, coach/client relationship, and
 * (below) a minimal but real workout-assignment vertical slice: one exercise
 * library, one program per client, one scheduled workout, real set logging.
 *
 * Full program builder (phases/weeks/templates/supersets/circuits) is
 * Milestone 2 — it will generalize `programs`/`scheduledWorkouts` rather than
 * replace them. Nutrition, check-ins, messaging, booking, subscriptions,
 * automation events are still intentionally not declared here yet.
 */

// Fixed lookup table rather than a free-text column so role assignment is
// constrained at the database level, not just in application code.
export const roles = sqliteTable('roles', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name', { enum: ['client', 'coach', 'admin'] }).notNull().unique(),
});

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(), // uuid, generated in application code
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    fullName: text('full_name').notNull(),
    roleId: integer('role_id').notNull().references(() => roles.id),
    emailVerifiedAt: text('email_verified_at'), // ISO 8601 UTC, null = unverified
    termsAcceptedAt: text('terms_accepted_at').notNull(),
    privacyConsentAt: text('privacy_consent_at').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    deletedAt: text('deleted_at'), // soft delete, supports the data-export/deletion workflow
  },
  (table) => ({
    emailUnique: uniqueIndex('users_email_unique').on(table.email),
  }),
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(), // random session token (not a JWT — revocable server-side)
    userId: text('user_id').notNull().references(() => users.id),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
    userAgent: text('user_agent'),
    ipHash: text('ip_hash'), // hashed, never store raw IP long-term
  },
  (table) => ({
    userIdx: index('sessions_user_idx').on(table.userId),
  }),
);

export const emailVerificationTokens = sqliteTable('email_verification_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  tokenHash: text('token_hash').notNull(),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull(),
  consumedAt: text('consumed_at'),
});

export const passwordResetTokens = sqliteTable('password_reset_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  tokenHash: text('token_hash').notNull(),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull(),
  consumedAt: text('consumed_at'),
});

export const coachProfiles = sqliteTable('coach_profiles', {
  userId: text('user_id').primaryKey().references(() => users.id),
  bio: text('bio'),
  specialties: text('specialties'), // JSON-encoded string array
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const clientProfiles = sqliteTable('client_profiles', {
  userId: text('user_id').primaryKey().references(() => users.id),
  dateOfBirth: text('date_of_birth'),
  timezone: text('timezone').notNull().default('UTC'),
  goals: text('goals'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const coachClientRelationships = sqliteTable(
  'coach_client_relationships',
  {
    id: text('id').primaryKey(),
    coachId: text('coach_id').notNull().references(() => users.id),
    clientId: text('client_id').notNull().references(() => users.id),
    status: text('status', { enum: ['active', 'paused', 'ended'] }).notNull().default('active'),
    startedAt: text('started_at').notNull(),
    endedAt: text('ended_at'),
  },
  (table) => ({
    coachIdx: index('coach_client_coach_idx').on(table.coachId),
    clientIdx: index('coach_client_client_idx').on(table.clientId),
    activePairUnique: uniqueIndex('coach_client_active_pair_unique').on(
      table.coachId,
      table.clientId,
      table.status,
    ),
  }),
);

/**
 * The app is invite-only for both roles — there is no open public signup.
 * A coach creates a 'client' invitation from their dashboard. A 'coach'
 * invitation can only be created by presenting the COACH_INVITE_CODE
 * secret (see server/routes/invitations.ts) — there's no admin UI yet, so
 * this is the bootstrap mechanism until one exists. Signup consumes a
 * still-pending, unexpired invitation and takes its email/role verbatim —
 * the signer never gets to pick their own role.
 */
export const invitations = sqliteTable(
  'invitations',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    role: text('role', { enum: ['client', 'coach'] }).notNull(),
    tokenHash: text('token_hash').notNull(),
    invitedByUserId: text('invited_by_user_id').references(() => users.id), // null for the coach-invite-code bootstrap path
    status: text('status', { enum: ['pending', 'accepted', 'revoked', 'expired'] })
      .notNull()
      .default('pending'),
    createdAt: text('created_at').notNull(),
    expiresAt: text('expires_at').notNull(),
    acceptedAt: text('accepted_at'),
    acceptedUserId: text('accepted_user_id').references(() => users.id),
  },
  (table) => ({
    tokenHashIdx: index('invitations_token_hash_idx').on(table.tokenHash),
    invitedByIdx: index('invitations_invited_by_idx').on(table.invitedByUserId),
  }),
);

// Leads are prospective clients who have not yet created an account.
export const leads = sqliteTable('leads', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  fullName: text('full_name'),
  source: text('source'), // e.g. "landing_page", "referral"
  status: text('status', { enum: ['new', 'contacted', 'converted', 'lost'] })
    .notNull()
    .default('new'),
  assignedCoachId: text('assigned_coach_id').references(() => users.id),
  createdAt: text('created_at').notNull(),
  convertedUserId: text('converted_user_id').references(() => users.id),
});

// Append-only audit trail for security-relevant and data-access events.
export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    actorUserId: text('actor_user_id').references(() => users.id),
    action: text('action').notNull(), // e.g. "auth.login", "auth.signup", "user.data_export"
    targetType: text('target_type'),
    targetId: text('target_id'),
    metadata: text('metadata'), // JSON-encoded, no secrets ever
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    actorIdx: index('audit_logs_actor_idx').on(table.actorUserId),
    actionIdx: index('audit_logs_action_idx').on(table.action),
  }),
);

/**
 * Exercise library. Providers are pluggable: `type` distinguishes a real
 * licensed provider from clearly-labeled temporary sample data, so nothing
 * pretends to have commercial video rights it doesn't have yet.
 */
export const exerciseProviders = sqliteTable('exercise_providers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type', { enum: ['sample', 'licensed'] }).notNull(),
  attributionText: text('attribution_text'), // required if the license mandates on-screen credit
  createdAt: text('created_at').notNull(),
});

export const exercises = sqliteTable(
  'exercises',
  {
    id: text('id').primaryKey(),
    providerId: text('provider_id').notNull().references(() => exerciseProviders.id),
    externalId: text('external_id'), // the provider's own ID, for re-sync/dedup
    name: text('name').notNull(),
    instructions: text('instructions').notNull(),
    equipment: text('equipment'), // JSON-encoded string array
    primaryMuscles: text('primary_muscles').notNull(), // JSON-encoded string array
    secondaryMuscles: text('secondary_muscles'), // JSON-encoded string array
    movementPattern: text('movement_pattern'),
    difficulty: text('difficulty', { enum: ['beginner', 'intermediate', 'advanced'] }),
    imageUrl: text('image_url'),
    videoUrl: text('video_url'), // null for sample-provider rows — no fabricated media
    licenseMetadata: text('license_metadata').notNull(), // e.g. "temporary_sample_data"
    syncStatus: text('sync_status', { enum: ['sample', 'synced', 'stale'] }).notNull().default('sample'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    providerIdx: index('exercises_provider_idx').on(table.providerId),
    nameIdx: index('exercises_name_idx').on(table.name),
  }),
);

// One client's assigned program. Deliberately single-client for Milestone 1;
// Milestone 2 generalizes this to multi-client templates/phases/weeks rather
// than replacing the table.
export const programs = sqliteTable(
  'programs',
  {
    id: text('id').primaryKey(),
    coachId: text('coach_id').notNull().references(() => users.id),
    clientId: text('client_id').notNull().references(() => users.id),
    name: text('name').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    clientIdx: index('programs_client_idx').on(table.clientId),
    coachIdx: index('programs_coach_idx').on(table.coachId),
  }),
);

export const scheduledWorkouts = sqliteTable(
  'scheduled_workouts',
  {
    id: text('id').primaryKey(),
    programId: text('program_id').notNull().references(() => programs.id),
    clientId: text('client_id').notNull().references(() => users.id),
    title: text('title').notNull(),
    notes: text('notes'),
    // Stored as an absolute UTC instant (ISO 8601). Display conversion happens
    // client-side using the client's stored timezone — never store a
    // wall-clock time without its offset resolved.
    scheduledAt: text('scheduled_at').notNull(),
    status: text('status', { enum: ['scheduled', 'completed', 'missed', 'skipped'] })
      .notNull()
      .default('scheduled'),
    completedAt: text('completed_at'),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    clientIdx: index('scheduled_workouts_client_idx').on(table.clientId),
    scheduledAtIdx: index('scheduled_workouts_scheduled_at_idx').on(table.scheduledAt),
  }),
);

export const workoutExercises = sqliteTable(
  'workout_exercises',
  {
    id: text('id').primaryKey(),
    scheduledWorkoutId: text('scheduled_workout_id').notNull().references(() => scheduledWorkouts.id),
    exerciseId: text('exercise_id').notNull().references(() => exercises.id),
    orderIndex: integer('order_index').notNull(),
    // Grouping for supersets/circuits: exercises sharing a groupId are
    // performed back-to-back. groupType distinguishes a plain single set
    // from a superset (one round, multiple exercises) or circuit (repeated
    // rounds). Null groupId = a standalone exercise, same as before this
    // migration.
    groupId: text('group_id'),
    groupType: text('group_type', { enum: ['superset', 'circuit'] }),
    groupRounds: integer('group_rounds'), // circuits only
    targetSets: integer('target_sets'),
    targetReps: integer('target_reps'),
    targetWeight: integer('target_weight'), // whole-number pounds for now; unit selection is a fast-follow, not built yet
    targetDurationSeconds: integer('target_duration_seconds'),
    targetDistanceMeters: integer('target_distance_meters'),
    restSeconds: integer('rest_seconds'),
    coachInstructions: text('coach_instructions'),
  },
  (table) => ({
    workoutIdx: index('workout_exercises_workout_idx').on(table.scheduledWorkoutId),
    exerciseIdx: index('workout_exercises_exercise_idx').on(table.exerciseId),
    groupIdx: index('workout_exercises_group_idx').on(table.groupId),
  }),
);

/**
 * Reusable workout templates. A coach builds one once and instantiates it
 * into `scheduled_workouts` for one or many clients (see
 * server/routes/templates.ts) — the template itself is never assigned
 * directly, so editing a template never rewrites history for a client who
 * already received a workout built from an earlier version of it.
 */
export const workoutTemplates = sqliteTable(
  'workout_templates',
  {
    id: text('id').primaryKey(),
    coachId: text('coach_id').notNull().references(() => users.id),
    name: text('name').notNull(),
    description: text('description'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    coachIdx: index('workout_templates_coach_idx').on(table.coachId),
  }),
);

export const templateExercises = sqliteTable(
  'template_exercises',
  {
    id: text('id').primaryKey(),
    templateId: text('template_id').notNull().references(() => workoutTemplates.id),
    exerciseId: text('exercise_id').notNull().references(() => exercises.id),
    orderIndex: integer('order_index').notNull(),
    groupId: text('group_id'),
    groupType: text('group_type', { enum: ['superset', 'circuit'] }),
    groupRounds: integer('group_rounds'),
    targetSets: integer('target_sets'),
    targetReps: integer('target_reps'),
    targetWeight: integer('target_weight'),
    targetDurationSeconds: integer('target_duration_seconds'),
    targetDistanceMeters: integer('target_distance_meters'),
    restSeconds: integer('rest_seconds'),
    coachInstructions: text('coach_instructions'),
  },
  (table) => ({
    templateIdx: index('template_exercises_template_idx').on(table.templateId),
  }),
);

export const exerciseSetLogs = sqliteTable(
  'exercise_set_logs',
  {
    id: text('id').primaryKey(),
    workoutExerciseId: text('workout_exercise_id').notNull().references(() => workoutExercises.id),
    clientId: text('client_id').notNull().references(() => users.id), // denormalized for fast history queries + authz checks
    setNumber: integer('set_number').notNull(),
    reps: integer('reps'),
    weight: integer('weight'), // same unit convention as targetWeight
    durationSeconds: integer('duration_seconds'),
    distanceMeters: integer('distance_meters'),
    rpe: integer('rpe'), // 1-10 scale, nullable
    restSeconds: integer('rest_seconds'),
    notes: text('notes'),
    completed: integer('completed', { mode: 'boolean' }).notNull().default(false),
    loggedAt: text('logged_at').notNull(),
  },
  (table) => ({
    workoutExerciseIdx: index('exercise_set_logs_workout_exercise_idx').on(table.workoutExerciseId),
    clientIdx: index('exercise_set_logs_client_idx').on(table.clientId),
  }),
);
