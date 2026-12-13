import { notFound } from 'next/navigation';
import { requireLocale } from '@/i18n/locale';
import { requireAccount, serverApi } from '@/lib/api/server';
import { ApiError } from '@/lib/api/client';
import type { Journey, RevisionUpdate } from './types';
import { StudentJourney } from './components/student-journey';
export async function RoadmapStudentPage({
  params,
}: {
  params: Promise<{ locale: string; id: string; segments?: string[] }>;
}) {
  const { locale: language, id, segments = [] } = await params,
    locale = requireLocale(language),
    account = await requireAccount(
      locale,
      `/${locale}/applications/${id}/roadmap`,
    );
  let journey: Journey;
  try {
    journey = await serverApi<Journey>(
      `/applications/${id}/roadmap` +
        (segments[3] ? '?step=' + encodeURIComponent(segments[3]) : ''),
      true,
    );
  } catch (e) {
    if (e instanceof ApiError && [400, 404].includes(e.status)) notFound();
    throw e;
  }
  if (
    segments.length &&
    segments[0] !== 'details' &&
    segments[0] !== 'updates' &&
    segments[0] !== 'stages'
  )
    notFound();
  if (
    segments[0] === 'stages' &&
    (!journey.document.stages.some((s) => s.id === segments[1]) ||
      (segments[2] && segments[2] !== 'steps') ||
      (segments[3] &&
        !journey.document.stages
          .find((s) => s.id === segments[1])
          ?.steps.some((p) => p.id === segments[3])))
  )
    notFound();
  let update: RevisionUpdate | undefined;
  if (segments[0] === 'updates' && journey.active && !journey.archived)
    update = await serverApi<RevisionUpdate>(
      `/applications/${id}/roadmap/update`,
      true,
    );
  return (
    <StudentJourney
      key={
        account.id + ':' + id + ':' + journey.version + ':' + segments.join('/')
      }
      initial={journey}
      locale={locale}
      user={account.id}
      segments={segments}
      update={update}
    />
  );
}
