import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Milestone 1 schema: users, roles, sessions, and the coach/client relationship.
 *
 * Additional Milestone 2+ tables (workouts, nutrition, check-ins, messaging,
 * booking, subscriptions, automation events)
 * are intentionally NOT declared here yet — they will be added as their own
 * migrations when each vertical slice is built, so every migration maps to a
 * real, shipped feature instead of a speculative empty table.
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
  emergencyContact: text('emergency_contact'), // JSON-encoded, sensitive
  medicalNotes: text('medical_notes'), // sensitive coach-visible notes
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

export const clientInvitations = sqliteTable(
  'client_invitations',
  {
    id: text('id').primaryKey(),
    coachId: text('coach_id').notNull().references(() => users.id),
    email: text('email'),
    tokenHash: text('token_hash').notNull(),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
    consumedAt: text('consumed_at'),
    consumedByUserId: text('consumed_by_user_id').references(() => users.id),
  },
  (table) => ({
    coachIdx: index('client_invitations_coach_idx').on(table.coachId),
    tokenUnique: uniqueIndex('client_invitations_token_unique').on(table.tokenHash),
  }),
);

export const formTemplates = sqliteTable(
  'form_templates',
  {
    id: text('id').primaryKey(),
    coachId: text('coach_id').references(() => users.id),
    title: text('title').notNull(),
    description: text('description').notNull(),
    fields: text('fields').notNull(), // JSON-encoded form field definitions
    status: text('status', { enum: ['active', 'archived'] }).notNull().default('active'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    coachIdx: index('form_templates_coach_idx').on(table.coachId),
  }),
);

export const clientFormSubmissions = sqliteTable(
  'client_form_submissions',
  {
    id: text('id').primaryKey(),
    templateId: text('template_id').notNull().references(() => formTemplates.id),
    clientId: text('client_id').notNull().references(() => users.id),
    answers: text('answers').notNull(), // JSON-encoded answer map
    flaggedForReview: integer('flagged_for_review', { mode: 'boolean' }).notNull().default(false),
    submittedAt: text('submitted_at').notNull(),
  },
  (table) => ({
    clientIdx: index('client_form_submissions_client_idx').on(table.clientId),
    templateIdx: index('client_form_submissions_template_idx').on(table.templateId),
  }),
);

export const clientFormAssignments = sqliteTable(
  'client_form_assignments',
  {
    id: text('id').primaryKey(),
    templateId: text('template_id').notNull().references(() => formTemplates.id),
    coachId: text('coach_id').notNull().references(() => users.id),
    clientId: text('client_id').notNull().references(() => users.id),
    status: text('status', { enum: ['assigned', 'submitted', 'reviewed', 'archived'] })
      .notNull()
      .default('assigned'),
    assignedAt: text('assigned_at').notNull(),
    submittedAt: text('submitted_at'),
    reviewedAt: text('reviewed_at'),
  },
  (table) => ({
    coachIdx: index('client_form_assignments_coach_idx').on(table.coachId),
    clientIdx: index('client_form_assignments_client_idx').on(table.clientId),
    clientTemplateUnique: uniqueIndex('client_form_assignments_unique').on(
      table.templateId,
      table.clientId,
      table.status,
    ),
  }),
);

export const exercises = sqliteTable(
  'exercises',
  {
    id: text('id').primaryKey(),
    provider: text('provider').notNull(), // e.g. "exercisedb", "ascend", "coach"
    providerExerciseId: text('provider_exercise_id'),
    name: text('name').notNull(),
    bodyPart: text('body_part').notNull(),
    targetMuscle: text('target_muscle').notNull(),
    equipment: text('equipment').notNull(),
    difficulty: text('difficulty'),
    instructions: text('instructions').notNull(), // JSON-encoded string array
    mediaType: text('media_type', { enum: ['video', 'gif'] }).notNull(),
    mediaUrl: text('media_url').notNull(),
    thumbnailUrl: text('thumbnail_url'),
    attribution: text('attribution'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    nameIdx: index('exercises_name_idx').on(table.name),
    targetIdx: index('exercises_target_idx').on(table.targetMuscle),
    providerUnique: uniqueIndex('exercises_provider_unique').on(
      table.provider,
      table.providerExerciseId,
    ),
  }),
);

export const programs = sqliteTable(
  'programs',
  {
    id: text('id').primaryKey(),
    coachId: text('coach_id').notNull().references(() => users.id),
    clientId: text('client_id').references(() => users.id),
    title: text('title').notNull(),
    goal: text('goal').notNull(),
    goalCategory: text('goal_category', { enum: ['fat_loss', 'maintenance', 'muscle_gain'] }),
    status: text('status', { enum: ['draft', 'assigned', 'archived'] }).notNull().default('draft'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    coachIdx: index('programs_coach_idx').on(table.coachId),
    clientIdx: index('programs_client_idx').on(table.clientId),
  }),
);

export const programDays = sqliteTable(
  'program_days',
  {
    id: text('id').primaryKey(),
    programId: text('program_id').notNull().references(() => programs.id),
    dayNumber: integer('day_number').notNull(),
    title: text('title').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    programIdx: index('program_days_program_idx').on(table.programId),
  }),
);

export const programExercises = sqliteTable(
  'program_exercises',
  {
    id: text('id').primaryKey(),
    programDayId: text('program_day_id').notNull().references(() => programDays.id),
    exerciseId: text('exercise_id').notNull().references(() => exercises.id),
    position: integer('position').notNull(),
    sets: integer('sets').notNull(),
    reps: text('reps').notNull(),
    rir: integer('rir'),
    restSeconds: integer('rest_seconds'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    dayIdx: index('program_exercises_day_idx').on(table.programDayId),
    exerciseIdx: index('program_exercises_exercise_idx').on(table.exerciseId),
  }),
);

export const workoutCompletions = sqliteTable(
  'workout_completions',
  {
    id: text('id').primaryKey(),
    programExerciseId: text('program_exercise_id').notNull().references(() => programExercises.id),
    clientId: text('client_id').notNull().references(() => users.id),
    completedForDate: text('completed_for_date').notNull(),
    completedAt: text('completed_at').notNull(),
  },
  (table) => ({
    clientIdx: index('workout_completions_client_idx').on(table.clientId),
    exerciseDateUnique: uniqueIndex('workout_completions_exercise_date_unique').on(
      table.programExerciseId,
      table.clientId,
      table.completedForDate,
    ),
  }),
);

export const clientActivityEvents = sqliteTable(
  'client_activity_events',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id').notNull().references(() => users.id),
    coachId: text('coach_id').references(() => users.id),
    eventType: text('event_type', {
      enum: ['form_submitted', 'program_assigned', 'exercise_completed', 'nutrition_logged', 'macro_updated'],
    }).notNull(),
    sourceId: text('source_id'),
    metadata: text('metadata').notNull(),
    occurredAt: text('occurred_at').notNull(),
  },
  (table) => ({
    clientIdx: index('client_activity_events_client_idx').on(table.clientId),
    coachIdx: index('client_activity_events_coach_idx').on(table.coachId),
    typeIdx: index('client_activity_events_type_idx').on(table.eventType),
  }),
);

export const nutritionLogs = sqliteTable(
  'nutrition_logs',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id').notNull().references(() => users.id),
    loggedForDate: text('logged_for_date').notNull(),
    source: text('source', { enum: ['manual', 'meal_photo', 'coach'] }).notNull(),
    mealName: text('meal_name').notNull(),
    calories: integer('calories').notNull(),
    proteinGrams: integer('protein_grams').notNull(),
    carbGrams: integer('carb_grams').notNull(),
    fatGrams: integer('fat_grams').notNull(),
    confidence: integer('confidence'),
    rawEstimate: text('raw_estimate'), // JSON-encoded provider response or manual metadata
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    clientIdx: index('nutrition_logs_client_idx').on(table.clientId),
    dateIdx: index('nutrition_logs_date_idx').on(table.loggedForDate),
  }),
);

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
