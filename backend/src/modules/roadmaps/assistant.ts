import { HTTPException } from 'hono/http-exception';
import { getJourney, sourceWarnings } from './repository.ts';
import { requireFeature } from '../billing/access.ts';
import { applicability } from './rules.ts';
export async function roadmapEvidence(
  user: string,
  application: string,
  stepId: string,
  locale: string,
) {
  await requireFeature(user, 'application_roadmaps');
  const row = await getJourney(user, application);
  const stage = row.document.stages.find((s) =>
      s.steps.some((step) => step.id === stepId),
    ),
    step = stage?.steps.find((step) => step.id === stepId);
  if (!step || !stage)
    throw new HTTPException(404, { message: 'Step not found.' });
  const state = applicability(
    [...stage.conditions, ...step.conditions],
    row.answers,
  );
  const sources = row.document.sources.filter((s) =>
    step.sourceIds.includes(s.id),
  );
  const warnings = await sourceWarnings(row.roadmapId, row.document);
  if (sources.some((s) => warnings.includes(s.id)))
    return {
      id: step.id,
      title: step.title,
      answer:
        locale === 'am'
          ? 'የዚህ እርምጃ ይፋዊ መመሪያዎች አዲስ ግምገማ ያስፈልጋቸዋል። በእርምጃው ገጽ ላይ ያለውን ይፋዊ ምንጭ ይመልከቱ፤ እገዛ ከፈለጉ ድጋፍ ያነጋግሩ።'
          : 'The official instructions for this step need a fresh review. Open the linked official source on the step page, or contact Support for help.',
      locale,
      kind: 'roadmap' as const,
      destination: null,
      slug: null,
      topic: null,
      url: `/${locale}/applications/${application}/roadmap/stages/${stage.id}/steps/${step.id}`,
    };
  const text = [
    row.document.title,
    stage.title,
    step.title,
    step.instructions,
    step.field,
    step.example ? 'Illustrative example: ' + step.example : '',
    'Applicability: ' + state,
    ...sources.map(
      (s) => 'Official source: ' + s.title + '; verified ' + s.verifiedOn,
    ),
  ].join('\n');
  return {
    id: step.id,
    title: step.title,
    answer: text.slice(0, 10000),
    locale,
    kind: 'roadmap' as const,
    destination: null,
    slug: null,
    topic: null,
    url: `/${locale}/applications/${application}/roadmap/stages/${stage.id}/steps/${step.id}`,
  };
}
