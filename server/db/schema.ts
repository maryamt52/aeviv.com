import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Milestone 1 schema: users, roles, sessions, and the coach/client relationship.
 *
 * Additional Milestone 2+ tables (exercises, programs, workouts, nutrition,
 * check-ins, messaging, booking, subscriptions, automation events, audit log)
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
