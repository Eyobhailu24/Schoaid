'use client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { roadmapMessages } from '@/i18n/roadmaps';
import { price } from '@/features/billing/types';
import type { Locale } from '@/i18n/messages';
import type { RoadmapDocument } from '../types';
import { MediaView } from './media-view';
export function DocumentView({
  document,
  locale,
  user,
  application,
  revision,
  changes,
}: {
  document: RoadmapDocument;
  locale: Locale;
  user: string;
  application?: string;
  revision?: string;
  changes?: { changed: string[]; added: string[] };
}) {
  const t = roadmapMessages[locale];
  return (
    <div className="grid gap-5" lang={document.locale}>
      <h2 className="text-2xl font-bold">{document.title}</h2>
      <p className="max-w-3xl whitespace-pre-line leading-relaxed text-muted-foreground">
        {document.summary}
      </p>
      {document.stages.map((stage) => (
        <section className="grid gap-4" key={stage.id}>
          <h2 className="text-2xl font-semibold">{stage.title}</h2>
          <p className="whitespace-pre-line text-muted-foreground">
            {stage.description}
          </p>
          {stage.steps.map((step) => (
            <Card className="gap-4 p-5" key={step.id}>
              <h3 className="text-lg font-semibold">{step.title}</h3>
              {changes?.changed.includes(step.id) && (
                <p className="text-sm text-primary">
                  {changes.added.includes(step.id)
                    ? t.addedStep
                    : t.updatedStep}
                </p>
              )}
              <p className="whitespace-pre-line leading-relaxed">
                {step.instructions}
              </p>
              {step.field && (
                <p>
                  {t.field}: {step.field}
                </p>
              )}
              {step.example && (
                <div className="rounded-xl bg-secondary/50 p-4">
                  <h4 className="mb-2 font-medium">{t.example}</h4>
                  <p className="whitespace-pre-line">{step.example}</p>
                </div>
              )}
              {step.fee && (
                <p>
                  {price(step.fee.amountMinor, step.fee.currency, locale)} ·{' '}
                  {step.fee.note}
                </p>
              )}
              {step.deadline && (
                <p>
                  {t.deadline}:{' '}
                  {new Intl.DateTimeFormat(locale, {
                    dateStyle: 'medium',
                    timeZone: 'UTC',
                  }).format(new Date(step.deadline + 'T00:00:00Z'))}
                </p>
              )}
              {step.officialUrl && (
                <Button asChild variant="outline" className="w-fit">
                  <a
                    href={step.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t.openForm}
                  </a>
                </Button>
              )}
              {step.media.map((m) => (
                <MediaView
                  locale={locale}
                  user={user}
                  attachment={m}
                  key={m.mediaId}
                  application={application}
                  revision={revision}
                />
              ))}
              <div className="grid gap-2 text-sm">
                {step.sourceIds
                  .map((id) => document.sources.find((s) => s.id === id))
                  .filter((s) => !!s)
                  .map((s) => (
                    <a
                      key={s.id}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {s.title}
                      {s.verifiedOn &&
                        ` · ${t.sourceDate}: ${new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(s.verifiedOn + 'T00:00:00Z'))}`}
                    </a>
                  ))}
              </div>
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}
