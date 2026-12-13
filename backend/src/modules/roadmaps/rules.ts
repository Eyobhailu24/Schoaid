import { randomUUID } from 'node:crypto';
import { HTTPException } from 'hono/http-exception';
import type { z } from 'zod';
import type {
  Answers,
  DocumentInput,
  RoadmapDocument,
  condition,
} from './schemas.ts';
export function materialize(value: DocumentInput): RoadmapDocument {
  return {
    ...value,
    sources: value.sources.map((s) => ({ ...s, id: s.id ?? randomUUID() })),
    stages: value.stages.map((s) => ({
      ...s,
      id: s.id ?? randomUUID(),
      steps: s.steps.map((step) => ({ ...step, id: step.id ?? randomUUID() })),
    })),
  };
}
export function applicability(
  conditions: z.infer<typeof condition>[],
  answers: Answers,
): 'required' | 'not_applicable' | 'needs_details' {
  let missing = false;
  for (const rule of conditions) {
    const value = answers[rule.field];
    if (!value) {
      missing = true;
      continue;
    }
    if (!rule.values.some((v) => v.toLowerCase() === value.toLowerCase()))
      return 'not_applicable';
  }
  return missing ? 'needs_details' : 'required';
}
export function descendants(document: RoadmapDocument, root: string) {
  const ids = new Set([root]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const stage of document.stages)
      for (const step of stage.steps)
        if (!ids.has(step.id) && step.dependsOn.some((id) => ids.has(id))) {
          ids.add(step.id);
          changed = true;
        }
  }
  ids.delete(root);
  return [...ids];
}
export function resumeStep(
  document: RoadmapDocument,
  answers: Answers,
  progress: { stepId: string; status: string }[],
) {
  const steps = document.stages.flatMap((stage) =>
      stage.steps.map((step) => ({
        ...step,
        applicability: applicability(
          [...stage.conditions, ...step.conditions],
          answers,
        ),
      })),
    ),
    byId = new Map(steps.map((step) => [step.id, step])),
    saved = new Map(progress.map((p) => [p.stepId, p.status]));
  const eligible = steps.filter(
    (step) =>
      step.applicability === 'required' &&
      (!saved.has(step.id) || saved.get(step.id) === 'pending') &&
      step.dependsOn.every((id) => {
        const parent = byId.get(id);
        return (
          parent &&
          (parent.applicability === 'not_applicable' ||
            saved.get(id) === 'complete' ||
            (!parent.required && saved.get(id) === 'skipped'))
        );
      }),
  );
  return {
    resumeStepId:
      (eligible.find((step) => step.required) ?? eligible[0])?.id ?? null,
    needsDetails: steps.some((step) => step.applicability === 'needs_details'),
  };
}
export function validateDocument(doc: RoadmapDocument, publishing = false) {
  if (
    doc.stages.reduce((n, s) => n + s.steps.length, 0) > 200 ||
    Buffer.byteLength(JSON.stringify(doc)) > 220000
  )
    throw new HTTPException(400, {
      message:
        'Keep a roadmap within 200 steps and 220 KB. Split longer journeys into separate roadmaps.',
    });
  const ids = [
    ...doc.sources.map((s) => s.id),
    ...doc.stages.map((s) => s.id),
    ...doc.stages.flatMap((s) => s.steps.map((step) => step.id)),
  ];
  if (new Set(ids).size !== ids.length)
    throw new HTTPException(400, {
      message: 'Roadmap identifiers must be unique.',
    });
  const steps = doc.stages.flatMap((s) => s.steps),
    byId = new Map(steps.map((s) => [s.id, s])),
    sourceIds = new Set(doc.sources.map((s) => s.id));
  const visited = new Set<string>(),
    visiting = new Set<string>();
  function visit(id: string) {
    if (visiting.has(id))
      throw new HTTPException(400, {
        message: 'Step prerequisites form a loop.',
      });
    if (visited.has(id)) return;
    const step = byId.get(id);
    if (!step)
      throw new HTTPException(400, {
        message: 'A prerequisite references a missing step.',
      });
    visiting.add(id);
    step.dependsOn.forEach(visit);
    visiting.delete(id);
    visited.add(id);
  }
  steps.forEach((step) => {
    visit(step.id);
    if (step.sourceIds.some((id) => !sourceIds.has(id)))
      throw new HTTPException(400, {
        message: 'A step references a missing source.',
      });
  });
  if (!publishing) return;
  const today = new Date().toISOString().slice(0, 10),
    old = new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10);
  if (
    !doc.summary ||
    !doc.stages.length ||
    doc.stages.some((s) => !s.steps.length) ||
    !steps.length
  )
    throw new HTTPException(400, {
      message: 'Add an overview and at least one step to every stage.',
    });
  if (
    !doc.sources.length ||
    doc.sources.some(
      (s) => !s.verifiedOn || s.verifiedOn > today || s.verifiedOn < old,
    )
  )
    throw new HTTPException(400, {
      message:
        'Verify every official source within the last 180 days before publishing.',
    });
  if (steps.some((s) => !s.instructions || !s.reviewed || !s.sourceIds.length))
    throw new HTTPException(400, {
      message:
        'Every step needs reviewed instructions and at least one official source.',
    });
}
export function revisionChanges(
  before: RoadmapDocument,
  after: RoadmapDocument,
) {
  const fingerprints = (doc: RoadmapDocument) =>
    new Map(
      doc.stages.flatMap((s) =>
        s.steps.map((step) => [
          step.id,
          JSON.stringify({
            step,
            conditions: s.conditions,
            sources: doc.sources
              .filter((source) => step.sourceIds.includes(source.id))
              .map(({ id, url }) => ({ id, url })),
          }),
        ]),
      ),
    );
  const previous = fingerprints(before),
    next = fingerprints(after),
    changed = new Set(
      [...next]
        .filter(([id, value]) => previous.get(id) !== value)
        .map(([id]) => id),
    );
  // A changed prerequisite invalidates completion of its dependent steps too.
  let again = true;
  while (again) {
    again = false;
    for (const s of after.stages)
      for (const p of s.steps)
        if (!changed.has(p.id) && p.dependsOn.some((id) => changed.has(id))) {
          changed.add(p.id);
          again = true;
        }
  }
  return {
    changed: [...changed],
    added: [...next.keys()].filter((id) => !previous.has(id)),
    removed: before.stages
      .flatMap((s) => s.steps)
      .filter((p) => !next.has(p.id))
      .map((p) => ({ id: p.id, title: p.title })),
  };
}
