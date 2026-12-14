import { pgSchema, uuid, text, bigint, boolean, timestamp } from 'drizzle-orm/pg-core';
const app = pgSchema('app');
export const mobileReleases = app.table('mobile_releases', {
  id: uuid().primaryKey().defaultRandom(),
  platform: text().notNull(),
  distribution: text().notNull(),
  version: text().notNull(),
  buildId: uuid('build_id').notNull(),
  commitSha: text('commit_sha').notNull(),
  format: text().notNull(),
  provider: text().notNull(),
  bucket: text().notNull(),
  objectKey: text('object_key').notNull(),
  sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
  sha256: text().notNull(),
  installUrl: text('install_url'),
  published: boolean().notNull().default(false),
  publishedAt: timestamp('published_at', { withTimezone: true }).notNull().defaultNow(),
});
