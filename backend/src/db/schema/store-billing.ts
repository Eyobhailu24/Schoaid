import { pgSchema, text, uuid, timestamp, boolean, bigint } from 'drizzle-orm/pg-core';
const app = pgSchema('app');
export const storeAccounts = app.table('store_accounts', {
  userId: text('user_id').primaryKey(),
  accountToken: uuid('account_token').notNull(),
  googleAccountId: text('google_account_id').notNull(),
});
export const storeSubscriptions = app.table('store_subscriptions', {
  id: uuid().primaryKey().defaultRandom(),
  userId: text('user_id').notNull(),
  provider: text().notNull(),
  environment: text().notNull(),
  referenceHash: text('reference_hash').notNull(),
  referenceEncrypted: text('reference_encrypted').notNull(),
  productId: text('product_id').notNull(),
  planCode: text('plan_code').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  active: boolean().notNull(),
  autoRenew: boolean('auto_renew').notNull().default(false),
  verificationOrder: bigint('verification_order', { mode: 'number' }).notNull().default(0),
  checkedAt: timestamp('checked_at', { withTimezone: true }).notNull().defaultNow(),
  nextCheckAt: timestamp('next_check_at', { withTimezone: true }).notNull().defaultNow(),
});
