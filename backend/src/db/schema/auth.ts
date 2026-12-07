import { pgTable, text, timestamp, boolean, index, unique, integer } from 'drizzle-orm/pg-core';

export const user = pgTable('user', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  stripeCustomerId: text(),
  image: text(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});

export const session = pgTable('session', {
  id: text().primaryKey(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  token: text().notNull().unique(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  ipAddress: text(),
  userAgent: text(),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
}, (table) => [index('session_user_id_idx').on(table.userId)]);

export const account = pgTable('account', {
  id: text().primaryKey(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text().notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  password: text(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
}, (table) => [index('account_user_id_idx').on(table.userId), unique().on(table.providerId, table.accountId)]);

export const verification = pgTable('verification', {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
}, (table) => [index('verification_identifier_idx').on(table.identifier)]);

export const subscription = pgTable('subscription', {
  id: text().primaryKey(), plan: text().notNull(), referenceId: text().notNull(),
  stripeCustomerId: text(), stripeSubscriptionId: text(), status: text(),
  periodStart: timestamp({ withTimezone: true }), periodEnd: timestamp({ withTimezone: true }),
  trialStart: timestamp({ withTimezone: true }), trialEnd: timestamp({ withTimezone: true }),
  cancelAtPeriodEnd: boolean().default(false), cancelAt: timestamp({ withTimezone: true }),
  canceledAt: timestamp({ withTimezone: true }), endedAt: timestamp({ withTimezone: true }),
  seats: integer(), billingInterval: text(), stripeScheduleId: text(),
}, (table) => [index('subscription_account_idx').on(table.referenceId, table.status)]);
