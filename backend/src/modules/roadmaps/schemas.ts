import { z } from 'zod';
export const id = z.uuid();
const text = (max: number) => z.string().trim().max(max);
export const officialUrl = z
  .url({ protocol: /^https$/ })
  .max(1000)
  .refine((value) => {
    const u = new URL(value);
    return !u.username && !u.password && !u.hash;
  }, 'Use an HTTPS source without credentials or a fragment.');
export const answers = z.object({
  citizenship: text(2)
    .regex(/^[A-Z]{2}$/)
    .optional(),
  residence: text(2)
    .regex(/^[A-Z]{2}$/)
    .optional(),
  degree: z.enum(['bachelor', 'master', 'doctorate']).optional(),
  funding: z.enum(['full', 'partial', 'self']).optional(),
  visaType: text(60).optional(),
  university: text(160).optional(),
});
export const condition = z
  .object({
    field: z.enum([
      'citizenship',
      'residence',
      'degree',
      'funding',
      'visaType',
      'university',
    ]),
    values: z.array(text(160).min(1)).min(1).max(30),
  })
  .refine(
    (c) =>
      c.values.every((value) =>
        c.field === 'citizenship' || c.field === 'residence'
          ? /^[A-Z]{2}$/.test(value)
          : c.field === 'degree'
            ? ['bachelor', 'master', 'doctorate'].includes(value)
            : c.field === 'funding'
              ? ['full', 'partial', 'self'].includes(value)
              : true,
      ),
    'Choose valid countries, degrees or funding options.',
  );
export const sourceInput = z.object({
  id: id.optional(),
  title: text(180).min(2),
  url: officialUrl,
  verifiedOn: z.iso.date().nullable().default(null),
});
export const annotation = z
  .object({
    label: text(180).min(1),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    width: z.number().positive().max(100),
    height: z.number().positive().max(100),
  })
  .refine(
    (v) => v.x + v.width <= 100 && v.y + v.height <= 100,
    'The annotation must fit inside the image.',
  );
export const attachment = z.object({
  mediaId: id,
  alt: text(500).min(2),
  caption: text(1000).default(''),
  annotations: z.array(annotation).max(20).default([]),
});
export const stepInput = z.object({
  id: id.optional(),
  title: text(180).min(2),
  instructions: text(12000).default(''),
  field: text(180).default(''),
  example: text(6000).default(''),
  officialUrl: officialUrl.nullable().default(null),
  required: z.boolean().default(true),
  conditions: z.array(condition).max(6).default([]),
  dependsOn: z.array(id).max(40).default([]),
  sourceIds: z.array(id).max(20).default([]),
  media: z.array(attachment).max(12).default([]),
  fee: z
    .object({
      amountMinor: z.number().int().nonnegative().max(1000000000),
      currency: z.string().regex(/^[A-Z]{3}$/),
      note: text(500),
    })
    .nullable()
    .default(null),
  deadline: z.iso.date().nullable().default(null),
  reviewed: z.boolean().default(false),
});
export const stageInput = z.object({
  id: id.optional(),
  title: text(180).min(2),
  description: text(3000).default(''),
  conditions: z.array(condition).max(6).default([]),
  steps: z.array(stepInput).max(60).default([]),
});
export const documentInput = z
  .object({
    title: text(180).min(3),
    summary: text(3000).default(''),
    locale: z.enum(['en', 'am']),
    country: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .nullable()
      .default(null),
    university: text(160).default(''),
    cycleIds: z.array(id).max(200).default([]),
    sources: z.array(sourceInput).max(60).default([]),
    stages: z.array(stageInput).max(30).default([]),
  })
  .refine(
    (doc) =>
      doc.stages.reduce((n, s) => n + s.steps.length, 0) <= 200 &&
      Buffer.byteLength(JSON.stringify(doc)) <= 220000,
    'Keep a roadmap within 200 steps and 220 KB. Split longer journeys into separate roadmaps.',
  );
export const editInput = documentInput.safeExtend({
  version: z.number().int().positive(),
});
export const versionInput = z.object({ version: z.number().int().positive() });
export const progressInput = z.object({
  version: z.number().int().positive(),
  status: z.enum(['pending', 'complete', 'skipped']),
  note: text(3000),
});
export const answersInput = z.object({
  version: z.number().int().positive(),
  answers,
});
export const startInput = z.object({ roadmapId: id });
export const updateInput = z.object({
  version: z.number().int().positive(),
  revisionId: id,
});
export const mediaInput = z
  .object({
    title: text(180).min(2),
    mime: z.enum([
      'image/png',
      'image/jpeg',
      'application/pdf',
      'video/mp4',
      'video/webm',
    ]),
    size: z.number().int().positive().max(104857600),
    transcript: text(20000).default(''),
  })
  .refine(
    (v) => v.mime.startsWith('video/') || v.size <= 10485760,
    'Images and PDFs must be at most 10 MB.',
  );
export type DocumentInput = z.infer<typeof documentInput>;
export type RoadmapDocument = Omit<DocumentInput, 'sources' | 'stages'> & {
  sources: (Omit<z.infer<typeof sourceInput>, 'id'> & { id: string })[];
  stages: (Omit<z.infer<typeof stageInput>, 'id' | 'steps'> & {
    id: string;
    steps: (Omit<z.infer<typeof stepInput>, 'id'> & { id: string })[];
  })[];
};
export type Answers = z.infer<typeof answers>;
