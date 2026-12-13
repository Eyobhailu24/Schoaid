import {
  pgSchema,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  boolean,
  primaryKey,
} from 'drizzle-orm/pg-core';
import type {
  RoadmapDocument,
  Answers,
} from '../../modules/roadmaps/schemas.ts';
const app = pgSchema('app');
export const roadmaps = app.table('roadmaps', {
  id: uuid().primaryKey().defaultRandom(),
  title: text().notNull(),
  locale: text().notNull(),
  country: text(),
  state: text().notNull().default('draft'),
  draft: jsonb().$type<RoadmapDocument>().notNull(),
  version: integer().notNull().default(1),
  revision: integer().notNull().default(0),
  publishedRevisionId: uuid('published_revision_id'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
export const roadmapRevisions = app.table('roadmap_revisions', {
  id: uuid().primaryKey().defaultRandom(),
  roadmapId: uuid('roadmap_id').notNull(),
  revision: integer().notNull(),
  document: jsonb().$type<RoadmapDocument>().notNull(),
  publishedAt: timestamp('published_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  actorId: text('actor_id'),
});
export const roadmapLinks = app.table(
  'roadmap_links',
  {
    roadmapId: uuid('roadmap_id').notNull(),
    cycleId: uuid('cycle_id').notNull(),
  },
  (t) => [primaryKey({ columns: [t.roadmapId, t.cycleId] })],
);
export const roadmapMedia = app.table('roadmap_media', {
  id: uuid().primaryKey().defaultRandom(),
  roadmapId: uuid('roadmap_id'),
  guideSlug: text('guide_slug'),
  guideLocale: text('guide_locale'),
  sourceKind: text('source_kind').notNull().default('upload'),
  youtubeId: text('youtube_id'),
  title: text().notNull(),
  mime: text().notNull(),
  provider: text(),
  bucket: text(),
  objectKey: text('object_key'),
  sizeBytes: integer('size_bytes').notNull(),
  status: text().notNull().default('pending'),
  transcript: text().notNull().default(''),
  sha256: text(),
  error: text(),
  uploadedBy: text('uploaded_by'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
export const applicationRoadmaps = app.table('application_roadmaps', {
  applicationId: uuid('application_id').primaryKey(),
  roadmapId: uuid('roadmap_id').notNull(),
  revisionId: uuid('revision_id').notNull(),
  answers: jsonb().$type<Answers>().notNull().default({}),
  version: integer().notNull().default(1),
  startedAt: timestamp('started_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
export const roadmapProgress = app.table(
  'roadmap_progress',
  {
    applicationId: uuid('application_id').notNull(),
    stepId: uuid('step_id').notNull(),
    title: text().notNull(),
    status: text().notNull().default('pending'),
    note: text().notNull().default(''),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.applicationId, t.stepId] })],
);
export const roadmapSourceChecks = app.table(
  'roadmap_source_checks',
  {
    roadmapId: uuid('roadmap_id').notNull(),
    sourceId: uuid('source_id').notNull(),
    url: text().notNull(),
    digest: text(),
    content: text().notNull().default(''),
    checkedAt: timestamp('checked_at', { withTimezone: true }),
    changed: boolean().notNull().default(false),
    error: text(),
  },
  (t) => [primaryKey({ columns: [t.roadmapId, t.sourceId, t.url] })],
);
