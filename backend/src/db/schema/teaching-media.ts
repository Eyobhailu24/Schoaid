import { pgSchema, uuid, text, integer, jsonb, primaryKey } from 'drizzle-orm/pg-core';
import type { z } from 'zod';
import type { attachment } from '../../modules/roadmaps/schemas.ts';
const app = pgSchema('app');
export const guideSteps = app.table(
  'guide_steps',
  {
    revisionId: uuid('revision_id').notNull(),
    stepKey: text('step_key').notNull(),
    position: integer().notNull(),
    title: text().notNull(),
    instructions: text().notNull(),
    fieldLabel: text('field_label'),
    exampleAnswer: text('example_answer'),
    actionUrl: text('action_url'),
    media: jsonb().$type<z.infer<typeof attachment>[]>().notNull().default([]),
  },
  (table) => [primaryKey({ columns: [table.revisionId, table.stepKey] })],
);
