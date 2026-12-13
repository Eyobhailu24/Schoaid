'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { FormSelect, FormSelectOption } from '@/components/ui/form-select';
import { ConfirmAction } from '@/features/admin/components/confirm-action';
import { locationOptions } from '@/features/account/location-options';
import { price } from '@/features/billing/types';
import { useAssistant } from '@/features/help/components/assistant-provider';
import { roadmapMessages } from '@/i18n/roadmaps';
import type { Locale } from '@/i18n/messages';
import type { Journey, Answers, RevisionUpdate, JourneyStep } from '../types';
import { useJourney, useJourneyWrite } from '../hooks/use-roadmaps';
import { MediaView } from './media-view';
import { DocumentView } from './document-view';
export function StudentJourney({
  initial,
  locale,
  user,
  segments = [],
  update,
}: {
  initial: Journey;
  locale: Locale;
  user: string;
  segments?: string[];
  update?: RevisionUpdate;
}) {
  const t = roadmapMessages[locale],
    query = useJourney(initial, user, segments[3]),
    journey = query.data ?? initial,
    write = useJourneyWrite(initial.applicationId, user),
    router = useRouter(),
    chat = useAssistant(),
    base = `/${locale}/applications/${journey.applicationId}/roadmap`,
    [answers, setAnswers] = useState<Answers>(initial.answers);
  const stage = journey.document.stages.find((s) => s.id === segments[1]),
    step = stage?.steps.find((s) => s.id === segments[3]);
  const [editVersion, setEditVersion] = useState(initial.version),
    [note, setNote] = useState(step?.progress.note ?? ''),
    [status, setStatus] = useState(step?.progress.status ?? 'pending');
  const stepPath = (id: string) => {
    const stage = journey.document.stages.find((s) =>
      s.steps.some((p) => p.id === id),
    );
    return base + '/stages/' + stage?.id + '/steps/' + id;
  };
  const progressLabel = (p: JourneyStep) =>
    p.applicability === 'not_applicable'
      ? t.not_applicable
      : p.applicability === 'needs_details'
        ? t.needs_details
        : p.progress.status === 'complete'
          ? t.completed
          : p.progress.status === 'skipped'
            ? t.skipped
            : t.pending;
  function saveDetails() {
    write.mutate(
      {
        kind: 'answers',
        value: {
          version: initial.version,
          answers: Object.fromEntries(
            Object.entries(answers).filter(([, v]) => !!v),
          ),
        },
      },
      { onSuccess: () => router.push(base) },
    );
  }
  function stepCard(p: JourneyStep) {
    return (
      <Link
        key={p.id}
        href={stepPath(p.id)}
        className="grid gap-2 rounded-xl bg-secondary/50 p-4 transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        <span className="font-medium">{p.title}</span>
        <span className="text-sm text-muted-foreground">
          {progressLabel(p)}
        </span>
        {p.required === false && (
          <span className="text-sm text-muted-foreground">{t.optional}</span>
        )}
      </Link>
    );
  }
  return (
    <main className="shell grid gap-5 py-7">
      <Link
        href={`/${locale}/applications`}
        className="text-sm font-medium text-primary"
      >
        {t.application}
      </Link>
      <header className="grid gap-3">
        <h1
          className="text-3xl font-bold tracking-tight sm:text-4xl"
          lang={journey.document.locale}
        >
          {journey.document.title}
        </h1>
        <p className="max-w-3xl text-muted-foreground">
          {journey.document.summary}
        </p>
        {journey.document.locale !== locale && (
          <p className="text-sm text-muted-foreground">{t.localeFallback}</p>
        )}
      </header>
      {journey.archived && (
        <p className="text-sm text-muted-foreground">{t.archivedHelp}</p>
      )}
      <nav aria-label={t.title} className="flex flex-wrap gap-2">
        <Button asChild variant={!segments.length ? 'secondary' : 'ghost'}>
          <Link href={base}>{t.stages}</Link>
        </Button>
        <Button
          asChild
          variant={segments[0] === 'details' ? 'secondary' : 'ghost'}
        >
          <Link href={base + '/details'}>{t.details}</Link>
        </Button>
        {journey.latestRevisionId !== journey.revisionId &&
          !journey.archived && (
            <Button asChild variant="outline">
              <Link href={base + '/updates'}>{t.updateAvailable}</Link>
            </Button>
          )}
      </nav>
      {!segments.length && journey.active && (
        <div className="flex flex-wrap gap-3">
          {journey.resumeStepId && (
            <Button asChild>
              <Link href={stepPath(journey.resumeStepId)}>{t.resume}</Link>
            </Button>
          )}
          {journey.needsDetails && (
            <Button asChild variant="outline">
              <Link href={base + '/details'}>{t.needs_details}</Link>
            </Button>
          )}
        </div>
      )}
      {!journey.active && (
        <Card className="gap-3 p-5">
          <p>{t.expired}</p>
          <Button asChild className="w-fit">
            <Link href={`/${locale}/pricing`}>{t.premium}</Link>
          </Button>
        </Card>
      )}
      {(write.error || query.error) && (
        <p role="alert" className="text-sm text-destructive">
          {write.error?.message || query.error?.message}
          <Button variant="ghost" onClick={() => router.refresh()}>
            {t.reload}
          </Button>
        </p>
      )}
      {write.isSuccess && (
        <p role="status" className="text-sm text-primary">
          {t.progressSaved}
        </p>
      )}
      {segments[0] === 'details' ? (
        <Card className="p-5">
          <div className="grid gap-5">
            <p className="text-sm text-muted-foreground">{t.detailsHelp}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(['citizenship', 'residence'] as const).map((key) => (
                <Label className="grid gap-2" key={key}>
                  {t[key]}
                  <FormSelect
                    disabled={!journey.active}
                    value={answers[key] ?? ''}
                    onValueChange={(value) =>
                      setAnswers({ ...answers, [key]: value })
                    }
                  >
                    <FormSelectOption value="">{t.unknown}</FormSelectOption>
                    {locationOptions(locale).countries.map((c) => (
                      <FormSelectOption key={c.code} value={c.code}>
                        {c.name}
                      </FormSelectOption>
                    ))}
                  </FormSelect>
                </Label>
              ))}
              {(['degree', 'funding'] as const).map((key) => (
                <Label key={key} className="grid gap-2">
                  {t[key]}
                  <FormSelect
                    disabled={!journey.active}
                    value={answers[key] ?? ''}
                    onValueChange={(value) =>
                      setAnswers({ ...answers, [key]: value })
                    }
                  >
                    <FormSelectOption value="">{t.unknown}</FormSelectOption>
                    {(key === 'degree'
                      ? (['bachelor', 'master', 'doctorate'] as const)
                      : (['full', 'partial', 'self'] as const)
                    ).map((v) => (
                      <FormSelectOption key={v} value={v}>
                        {t[v]}
                      </FormSelectOption>
                    ))}
                  </FormSelect>
                </Label>
              ))}
              {(['visaType', 'university'] as const).map((key) => (
                <Label key={key} className="grid gap-2">
                  {t[key]}
                  <Input
                    disabled={!journey.active}
                    maxLength={key === 'visaType' ? 60 : 160}
                    value={answers[key] ?? ''}
                    onChange={(e) =>
                      setAnswers({ ...answers, [key]: e.target.value })
                    }
                  />
                </Label>
              ))}
            </div>
            <ConfirmAction
              locale={locale}
              label={t.saveProgress}
              description={t.detailsHelp}
              disabled={write.isPending || !journey.active}
              onConfirm={saveDetails}
            />
          </div>
        </Card>
      ) : segments[0] === 'updates' ? (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">{t.updateHelp}</p>
          {update && journey.active && (
            <>
              <DocumentView
                document={update.document}
                locale={locale}
                user={user}
                application={journey.applicationId}
                revision={initial.latestRevisionId ?? undefined}
                changes={update.changes}
              />
              {!!update.changes.removed.length && (
                <Card className="gap-3 p-5">
                  <h2 className="text-lg font-semibold">{t.removedSteps}</h2>
                  {update.changes.removed.map((p) => (
                    <p key={p.id}>{p.title}</p>
                  ))}
                </Card>
              )}
              <ConfirmAction
                locale={locale}
                label={t.adopt}
                disabled={
                  write.isPending ||
                  journey.archived ||
                  journey.latestRevisionId === journey.revisionId ||
                  journey.latestRevisionId !== initial.latestRevisionId
                }
                description={t.updateHelp}
                onConfirm={() =>
                  write.mutate(
                    {
                      kind: 'update',
                      version: journey.version,
                      revisionId: initial.latestRevisionId!,
                    },
                    { onSuccess: () => router.push(base) },
                  )
                }
              />
            </>
          )}
        </div>
      ) : step ? (
        <Card className="gap-5 p-5 sm:p-7">
          <Link
            href={base + '/stages/' + stage!.id}
            className="text-sm font-medium text-primary"
          >
            {stage!.title}
          </Link>
          <h2 className="text-2xl font-semibold" lang={journey.document.locale}>
            {step.title}
          </h2>
          <p className="text-sm text-muted-foreground">{progressLabel(step)}</p>
          {journey.active && (
            <p className="text-sm text-muted-foreground">
              {step.required ? t.required : t.optional}
            </p>
          )}
          {journey.active && (
            <>
              {step.applicability !== 'required' && (
                <Button asChild variant="outline" className="w-fit">
                  <Link href={base + '/details'}>{t.details}</Link>
                </Button>
              )}
              <div
                className="grid max-w-3xl gap-4"
                lang={journey.document.locale}
              >
                {step.sourceIds?.some((id) =>
                  journey.sourceWarnings.includes(id),
                ) && (
                  <p
                    role="status"
                    className="rounded-xl bg-secondary p-4 text-sm"
                  >
                    {t.sourceReview}
                  </p>
                )}
                <p className="whitespace-pre-line leading-relaxed">
                  {step.instructions}
                </p>
                {step.field && (
                  <div>
                    <h3 className="font-semibold">{t.field}</h3>
                    <p className="mt-2">{step.field}</p>
                  </div>
                )}
                {step.example && (
                  <div className="rounded-xl bg-secondary/50 p-4">
                    <h3 className="font-semibold">{t.example}</h3>
                    <p className="mt-2 whitespace-pre-line leading-relaxed">
                      {step.example}
                    </p>
                  </div>
                )}
                {step.fee && (
                  <p className="text-sm">
                    {t.fee}:{' '}
                    {price(step.fee.amountMinor, step.fee.currency, locale)} ·{' '}
                    {step.fee.note}
                  </p>
                )}
                {step.deadline && (
                  <p className="text-sm">
                    {t.deadline}:{' '}
                    {new Intl.DateTimeFormat(locale, {
                      dateStyle: 'medium',
                      timeZone: 'UTC',
                    }).format(new Date(step.deadline + 'T00:00:00Z'))}
                  </p>
                )}
                {step.dependsOn?.length ? (
                  <section className="grid gap-2">
                    <h3 className="font-semibold">{t.dependencies}</h3>
                    <p className="text-sm text-muted-foreground">
                      {t.prerequisites}
                    </p>
                    {step.dependsOn.map((id) => (
                      <Link
                        className="text-sm font-medium text-primary hover:underline"
                        href={stepPath(id)}
                        key={id}
                      >
                        {
                          journey.document.stages
                            .flatMap((s) => s.steps)
                            .find((p) => p.id === id)?.title
                        }
                      </Link>
                    ))}
                  </section>
                ) : null}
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
                {step.media?.map((m) => (
                  <MediaView
                    key={m.mediaId}
                    locale={locale}
                    user={user}
                    application={journey.applicationId}
                    attachment={m}
                  />
                ))}
                <section className="grid gap-2 text-sm">
                  <h3 className="font-semibold">{t.sources}</h3>
                  {step.sourceIds
                    ?.map((id) =>
                      journey.document.sources?.find((s) => s.id === id),
                    )
                    .filter((s) => !!s)
                    .map((s) => (
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                        key={s.id}
                      >
                        {s.title}
                        {s.verifiedOn &&
                          ` · ${t.sourceDate}: ${new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(s.verifiedOn + 'T00:00:00Z'))}`}
                      </a>
                    ))}
                </section>
              </div>
              <Button
                variant="outline"
                className="w-fit"
                onClick={() => {
                  chat.openChat();
                  chat.setDraft(t.ask + ': ' + step.title);
                }}
              >
                {t.ask}
              </Button>
            </>
          )}
          <form
            className="grid gap-4 border-t pt-5"
            onSubmit={(event) => {
              event.preventDefault();
              write.mutate(
                {
                  kind: 'progress',
                  step: step.id,
                  value: { version: editVersion, status, note },
                },
                { onSuccess: () => setEditVersion((value) => value + 1) },
              );
            }}
          >
            <Label className="grid gap-2">
              {t.note}
              <Textarea
                readOnly={!journey.active}
                maxLength={3000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <span className="text-sm font-normal text-muted-foreground">
                {t.notesHelp}
              </span>
            </Label>
            {journey.active && (
              <>
                <Label className="grid max-w-sm gap-2">
                  {t.progress}
                  <FormSelect
                    value={status}
                    onValueChange={(s) => setStatus(s as typeof status)}
                  >
                    <FormSelectOption value="pending">
                      {t.pending}
                    </FormSelectOption>
                    <FormSelectOption
                      disabled={step.applicability !== 'required'}
                      value="complete"
                    >
                      {t.complete}
                    </FormSelectOption>
                    <FormSelectOption
                      disabled={
                        step.required && step.applicability !== 'not_applicable'
                      }
                      value="skipped"
                    >
                      {t.skipped}
                    </FormSelectOption>
                  </FormSelect>
                </Label>
                <Button className="w-fit" disabled={write.isPending}>
                  {t.saveProgress}
                </Button>
              </>
            )}
          </form>
        </Card>
      ) : stage ? (
        <section className="grid gap-4">
          <h2 className="text-2xl font-semibold">{stage.title}</h2>
          {journey.active && stage.description && (
            <p className="max-w-3xl whitespace-pre-line text-muted-foreground">
              {stage.description}
            </p>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {stage.steps.map(stepCard)}
          </div>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {journey.document.stages.map((s) => (
            <Card className="gap-4 p-5" key={s.id}>
              <Link
                className="text-xl font-semibold hover:text-primary"
                href={base + '/stages/' + s.id}
              >
                {s.title}
              </Link>
              <div className="grid gap-3">{s.steps.map(stepCard)}</div>
            </Card>
          ))}
        </div>
      )}
      {!!journey.retiredProgress.length && (
        <Card className="gap-3 p-5">
          <h2 className="text-lg font-semibold">{t.retired}</h2>
          {journey.retiredProgress.map((p) => (
            <div key={p.stepId}>
              <h3 className="font-medium">{p.title}</h3>
              <p className="whitespace-pre-line text-sm text-muted-foreground">
                {p.note}
              </p>
            </div>
          ))}
        </Card>
      )}
    </main>
  );
}
