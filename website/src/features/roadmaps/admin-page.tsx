import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { requireLocale } from '@/i18n/locale';
import { roadmapMessages } from '@/i18n/roadmaps';
import { requireAccount, serverApi } from '@/lib/api/server';
import { ApiError } from '@/lib/api/client';
import { AdminEditor } from './components/admin-editor';
import { DocumentView } from './components/document-view';
import type { Roadmap, RoadmapDocument } from './types';
export async function RoadmapAdminPage({
  params,
}: {
  params: Promise<{ locale: string; segments?: string[] }>;
}) {
  const { locale: language, segments = [] } = await params,
    locale = requireLocale(language),
    t = roadmapMessages[locale],
    base = `/${locale}/admin/roadmaps`,
    account = await requireAccount(locale, base);
  if (!account.roadmaps) notFound();
  const [id, section, stageId, child, itemId] = segments;
  if (!id || id === 'coverage' || id === 'new')
    return (
      <div className="grid gap-5">
        <nav aria-label={t.title} className="flex flex-wrap gap-2">
          {[
            ['', t.list],
            ['/coverage', t.coverage],
          ].map(([path, label]) => (
            <Button asChild variant="ghost" key={path}>
              <Link
                href={base + path}
                aria-current={
                  (id === 'coverage' ? path === '/coverage' : path === '')
                    ? 'page'
                    : undefined
                }
              >
                {label}
              </Link>
            </Button>
          ))}
        </nav>
        <AdminEditor
          locale={locale}
          view={
            id === 'coverage' ? 'coverage' : id === 'new' ? 'overview' : 'list'
          }
        />
      </div>
    );
  let roadmap: Roadmap;
  try {
    roadmap = await serverApi<Roadmap>('/admin/roadmaps/' + id, true);
  } catch (error) {
    if (error instanceof ApiError && [400, 404].includes(error.status))
      notFound();
    throw error;
  }
  let view = section ?? 'overview';
  if (section === 'stages' && stageId) {
    view = child === 'steps' && itemId ? 'step' : 'stage';
    if (
      stageId !== 'new' &&
      !roadmap.draft.stages.some((s) => s.id === stageId)
    )
      notFound();
    if (
      view === 'step' &&
      itemId !== 'new' &&
      !roadmap.draft.stages
        .find((s) => s.id === stageId)
        ?.steps.some((p) => p.id === itemId)
    )
      notFound();
  }
  if (section === 'sources' && stageId) {
    view = 'source';
    if (
      stageId !== 'new' &&
      !roadmap.draft.sources.some((s) => s.id === stageId)
    )
      notFound();
  }
  if (section === 'media' && stageId)
    view = stageId === 'new' ? 'media-new' : 'media-detail';
  if (
    ![
      'overview',
      'stages',
      'stage',
      'step',
      'sources',
      'source',
      'media',
      'media-new',
      'media-detail',
      'history',
      'preview',
    ].includes(view)
  )
    notFound();
  let document: RoadmapDocument | undefined;
  if (view === 'preview' || (section === 'history' && stageId)) {
    const revision =
      section === 'history' ? stageId : roadmap.publishedRevisionId;
    if (revision) {
      try {
        document = (
          await serverApi<{ document: RoadmapDocument }>(
            `/admin/roadmaps/${id}/history/${revision}`,
            true,
          )
        ).document;
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) notFound();
        throw e;
      }
    }
  }
  return (
    <div className="grid gap-5">
      <Link className="text-sm font-medium text-primary" href={base}>
        {t.back}
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">{roadmap.title}</h1>
      <nav className="flex flex-wrap gap-2" aria-label={t.title}>
        {(
          [
            'overview',
            'stages',
            'sources',
            'media',
            'history',
            'preview',
          ] as const
        ).map((key) => (
          <Button
            asChild
            variant={(section ?? 'overview') === key ? 'secondary' : 'ghost'}
            key={key}
          >
            <Link
              href={base + '/' + id + (key === 'overview' ? '' : '/' + key)}
              aria-current={
                (section ?? 'overview') === key ? 'page' : undefined
              }
            >
              {t[key]}
            </Link>
          </Button>
        ))}
      </nav>
      {document ? (
        <DocumentView document={document} locale={locale} user={account.id} />
      ) : view === 'preview' ? (
        <p>{t.noPublished}</p>
      ) : (
        <AdminEditor
          key={id + ':' + roadmap.version + ':' + segments.join('/')}
          locale={locale}
          roadmap={roadmap}
          view={view}
          stageId={section === 'stages' ? stageId : undefined}
          itemId={section === 'stages' ? itemId : stageId}
        />
      )}
    </div>
  );
}
