import { z } from 'zod';
import {
  id,
  documentInput,
  sourceInput,
  stageInput,
  stepInput,
  answers,
} from './schemas.ts';
export const documentOutput = documentInput.safeExtend({
  sources: z.array(sourceInput.extend({ id })),
  stages: z.array(
    stageInput.extend({ id, steps: z.array(stepInput.extend({ id })) }),
  ),
});
export const savedOutput = z.object({
  id,
  document: documentOutput,
  version: z.number().int().positive(),
});
export const roadmapOutput = z.object({
  id,
  title: z.string(),
  locale: z.enum(['en', 'am']),
  country: z.string().nullable(),
  state: z.enum(['draft', 'in_review', 'published', 'archived']),
  draft: documentOutput,
  version: z.number().int().positive(),
  revision: z.number().int().nonnegative(),
  publishedRevisionId: id.nullable(),
});
const progress = z.object({
  stepId: id,
  title: z.string(),
  status: z.enum(['pending', 'complete', 'skipped']),
  note: z.string(),
});
const journeyStep = stepInput.partial().extend({
  id,
  title: z.string(),
  applicability: z.enum(['required', 'not_applicable', 'needs_details']),
  progress,
});
const journeyDocument = z.object({
  title: z.string(),
  locale: z.enum(['en', 'am']),
  summary: z.string(),
  country: z.string().nullable().optional(),
  university: z.string().optional(),
  cycleIds: z.array(id).optional(),
  sources: z.array(sourceInput.extend({ id })).optional(),
  stages: z.array(
    stageInput
      .partial()
      .extend({ id, title: z.string(), steps: z.array(journeyStep) }),
  ),
});
export const journeyOutput = z.object({
  resumeStepId: id.nullable(),
  needsDetails: z.boolean(),
  applicationId: id,
  roadmapId: id,
  revisionId: id,
  latestRevisionId: id.nullable(),
  latestRevision: z.number().int(),
  archived: z.boolean(),
  version: z.number().int().positive(),
  answers,
  active: z.boolean(),
  sourceWarnings: z.array(id),
  retiredProgress: z.array(progress),
  document: journeyDocument,
});
export const previewsOutput = z
  .array(
    z.object({
      id,
      title: z.string(),
      locale: z.enum(['en', 'am']),
      country: z.string().nullable(),
      revision: z.number().int(),
      summary: z.string(),
      stages: z.array(z.object({ id, title: z.string() })),
    }),
  )
  .max(30);
export const playbackOutput = z.object({
  sourceKind: z.enum(['upload','youtube']), youtubeId:z.string().nullable(),
  url: z.url(),
  mime: z.string(),
  transcript: z.string(),
  expiresIn: z.number().int().positive(),
});
export const mediaOutput = z.object({
  sourceKind:z.enum(['upload','youtube']),url:z.url().nullable(),
  id,
  title: z.string(),
  mime: z.string(),
  size: z.number().int(),
  status: z.enum(['pending', 'scanning', 'ready', 'rejected', 'deleted']),
  transcript: z.string(),
  error: z.string().nullable(),
});
