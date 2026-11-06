import { sqliteTable, text, integer, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

export const usageEvents = sqliteTable(
  'usage_events',
  {
    id: text('id').primaryKey(),
    visitor: text('visitor').notNull(),
    session: text('session').notNull(),
    event: text('event').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('usage_session_event').on(table.session, table.event),
    index('usage_created').on(table.createdAt),
  ],
);

export const feedback = sqliteTable(
  'feedback',
  {
    id: text('id').primaryKey(),
    visitor: text('visitor').notNull(),
    kind: text('kind').notNull(),
    message: text('message').notNull(),
    status: text('status').notNull().default('new'),
    language: text('language').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('feedback_created').on(table.createdAt),
    index('feedback_visitor').on(table.visitor, table.createdAt),
  ],
);

export const siteSettings = sqliteTable('site_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const adminAccount = sqliteTable('admin_account', {
  id: integer('id').primaryKey(),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
  salt: text('salt').notNull(),
  iterations: integer('iterations').notNull(),
});

export const adminSessions = sqliteTable('admin_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  expiresAt: integer('expires_at').notNull(),
});

export const adminAttempts = sqliteTable(
  'admin_attempts',
  {
    id: text('id').primaryKey(),
    ipHash: text('ip_hash').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('admin_attempts_time').on(table.createdAt)],
);

export const usageV2 = sqliteTable(
  'usage_v2',
  {
    id: text('id').primaryKey(),
    visitor: text('visitor').notNull(),
    session: text('session').notNull(),
    event: text('event').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('usage_v2_session_event').on(table.session, table.event),
    index('usage_v2_created').on(table.createdAt),
  ],
);
export const usageExclusions = sqliteTable('usage_exclusions', {
  visitor: text('visitor').primaryKey(),
  reason: text('reason').notNull(),
});
