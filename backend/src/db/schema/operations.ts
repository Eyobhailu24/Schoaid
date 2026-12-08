import { pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';
const app = pgSchema('app');
export const workerHeartbeats = app.table('worker_heartbeats', {
  id: text('id').primaryKey(), seenAt: timestamp('seen_at', { withTimezone: true }).notNull().defaultNow(),
});
export const automationRuns = app.table('automation_runs', {
  id: uuid('id').primaryKey().defaultRandom(), kind: text('kind').notNull(), jobId: uuid('job_id'),
  status: text('status').notNull(), startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }), error: text('error'),
});
