'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { FormSelect, FormSelectOption } from '@/components/ui/form-select';
import { ConfirmAction } from '@/features/admin/components/confirm-action';
import { RecordPicker } from '@/features/admin/components/record-picker';
import { ResourceList } from '@/features/admin/components/resource-list';
import {
  currencyDigits,
  parsePriceAmount,
} from '@/features/admin/price-format';
import { locationOptions } from '@/features/account/location-options';
import { roadmapMessages } from '@/i18n/roadmaps';
import type { Locale } from '@/i18n/messages';
import type { Roadmap, Step, Stage, Source } from '../types';
import {
  useRoadmapWrite,
  useRoadmapAction,
  useRoadmapJob,
  useRoadmapLinks,
  useRoadmapMedia,
  useRoadmapSources,
  useRoadmapTools,
} from '../hooks/use-roadmaps';
import {
  ConditionsEditor,
  AttachmentsEditor,
  Choices,
} from './editor-controls';
import { MediaView } from './media-view';
import { JobFeedback } from './job-feedback';
type Props = {
  locale: Locale;
  roadmap?: Roadmap;
  view: string;
  stageId?: string;
  itemId?: string;
};
const newStep: Omit<Step, 'id'> = {
  title: '',
  instructions: '',
  field: '',
  example: '',
  officialUrl: null,
  required: true,
  conditions: [],
  dependsOn: [],
  sourceIds: [],
  media: [],
  fee: null,
  deadline: null,
  reviewed: false,
};
export function AdminEditor(props: Props) {
  const { locale, roadmap, view, stageId, itemId } = props,
    t = roadmapMessages[locale],
    account = useAdminAccount(),
    router = useRouter(),
    id = roadmap?.id ?? '',
    base = `/${locale}/admin/roadmaps`,
    path = base + '/' + id;
  const write = useRoadmapWrite(roadmap?.id),
    actions = useRoadmapAction(id),
    jobs = useRoadmapJob(id),
    tools = useRoadmapTools(id, account.id);
  const [doc, setDoc] = useState(
      roadmap?.draft ?? {
        title: '',
        summary: '',
        locale,
        country: null,
        university: '',
        cycleIds: [],
        sources: [],
        stages: [],
      },
    ),
    [localError, setLocalError] = useState(''),
    [pendingCycle, setPendingCycle] = useState('');
  const stage = doc.stages.find((s) => s.id === stageId),
    existingStep = stage?.steps.find((s) => s.id === itemId),
    existingSource = doc.sources.find((s) => s.id === itemId);
  const [step, setStep] = useState<
    Partial<Pick<Step, 'id'>> & Omit<Step, 'id'>
  >(existingStep ?? newStep);
  const [stageValue, setStageValue] = useState<
    Partial<Pick<Stage, 'id'>> & Omit<Stage, 'id'>
  >(stage ?? { title: '', description: '', conditions: [], steps: [] });
  const [source, setSource] = useState<
    Partial<Pick<Source, 'id'>> & Omit<Source, 'id'>
  >(existingSource ?? { title: '', url: '', verifiedOn: null });
  const [amount, setAmount] = useState(
    existingStep?.fee
      ? String(
          existingStep.fee.amountMinor /
            10 ** currencyDigits(existingStep.fee.currency),
        )
      : '',
  );
  const [currency, setCurrency] = useState(
      existingStep?.fee?.currency ?? 'USD',
    ),
    [feeNote, setFeeNote] = useState(existingStep?.fee?.note ?? '');
  const busy =
      write.isPending || actions.isPending || tools.isPending || jobs.isPending,
    error =
      localError ||
      write.error?.message ||
      actions.error?.message ||
      tools.error?.message ||
      jobs.error?.message;
  function save(
    value: unknown,
    after?: (result: { id: string; document: Roadmap['draft'] }) => void,
  ) {
    setLocalError('');
    write.mutate(
      {
        ...(value as object),
        ...(roadmap ? { version: roadmap.version } : {}),
      },
      {
        onSuccess: (result) => {
          if (after) after(result);
          else router.replace(base + '/' + result.id);
        },
      },
    );
  }
  const canEdit = account.editRoadmaps,
    dirty =
      !!roadmap &&
      (JSON.stringify(doc) !== JSON.stringify(roadmap.draft) || !!pendingCycle);
  const controls = (
    <>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {write.isSuccess && (
        <p role="status" className="text-sm text-primary">
          {t.saved}
        </p>
      )}
      <Button disabled={busy || !canEdit}>{t.save}</Button>
    </>
  );
  function removeStep(document: typeof doc, ids: string[]) {
    return {
      ...document,
      stages: document.stages.map((s) => ({
        ...s,
        steps: s.steps
          .filter((p) => !ids.includes(p.id))
          .map((p) => ({
            ...p,
            dependsOn: p.dependsOn.filter((id) => !ids.includes(id)),
          })),
      })),
    };
  }
  if (view === 'coverage')
    return (
      <div className="grid gap-4">
        {canEdit && (
          <div className="grid justify-items-start gap-2">
            <p className="text-sm text-muted-foreground">{t.prepareHelp}</p>
            <ConfirmAction
              locale={locale}
              label={t.prepare}
              disabled={busy}
              onConfirm={() => tools.mutate({ kind: 'prepare' })}
            />
            {tools.error && <p role="alert">{tools.error.message}</p>}
            {tools.isSuccess && (
              <p role="status" className="text-sm">
                {t.queued}
              </p>
            )}
          </div>
        )}
        <ResourceList
          locale={locale}
          title={t.coverage}
          endpoint="/admin/roadmaps/coverage"
          basePath={base}
          itemQuery="cycle"
          columns={[
            { key: 'title', label: t.scholarships },
            { key: 'country', label: t.country },
            { key: 'cycle', label: t.application },
            { key: 'status', label: t.states },
          ]}
          valueLabels={t}
        />
      </div>
    );
  if (view === 'list')
    return (
      <div className="grid gap-4">
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                tools.mutate(
                  { kind: 'template' },
                  {
                    onSuccess: (result) => {
                      if (
                        result &&
                        typeof result === 'object' &&
                        'id' in result
                      )
                        router.push(base + '/' + String(result.id));
                    },
                  },
                )
              }
            >
              {t.templateName} · US
            </Button>
            {error && <p role="alert">{error}</p>}
          </div>
        )}
        <ResourceList
          locale={locale}
          title={t.title}
          endpoint="/admin/roadmaps/list"
          basePath={base}
          create={canEdit}
          columns={[
            { key: 'title', label: t.titleLabel },
            { key: 'locale', label: t.language },
            { key: 'state', label: t.states },
          ]}
          valueLabels={t}
        />
      </div>
    );
  if (view === 'stages')
    return (
      <ResourceList
        locale={locale}
        title={t.stages}
        endpoint={`/admin/roadmaps/${id}/stages/list`}
        basePath={path + '/stages'}
        create={canEdit}
        columns={[{ key: 'title', label: t.titleLabel }]}
      />
    );
  if (view === 'sources')
    return <SourceList locale={locale} roadmap={roadmap!} />;
  if (view === 'media' || view === 'media-detail' || view === 'media-new')
    return (
      <MediaEditor
        locale={locale}
        roadmap={roadmap!}
        view={view}
        itemId={itemId}
      />
    );
  if (view === 'history')
    return (
      <ResourceList
        locale={locale}
        title={t.history}
        endpoint={`/admin/roadmaps/${id}/history`}
        basePath={path + '/history'}
        columns={[
          { key: 'revision', label: t.version },
          { key: 'publishedAt', label: t.published, date: true },
        ]}
      />
    );
  if (view === 'stage')
    return (
      <div className="grid gap-5">
        <Card className="p-5">
          <form
            className="grid gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              save(
                {
                  ...doc,
                  stages: stage
                    ? doc.stages.map((s) => (s.id === stageId ? stageValue : s))
                    : [...doc.stages, stageValue],
                },
                (result) =>
                  router.replace(
                    `${base}/${result.id}/stages/${stage?.id ?? result.document.stages.at(-1)!.id}`,
                  ),
              );
            }}
          >
            <Label className="grid gap-2">
              {t.titleLabel}
              <Input
                required
                minLength={2}
                maxLength={180}
                value={stageValue.title}
                onChange={(e) =>
                  setStageValue({ ...stageValue, title: e.target.value })
                }
              />
            </Label>
            <Label className="grid gap-2">
              {t.description}
              <Textarea
                maxLength={3000}
                value={stageValue.description}
                onChange={(e) =>
                  setStageValue({ ...stageValue, description: e.target.value })
                }
              />
            </Label>
            <ConditionsEditor
              locale={locale}
              value={stageValue.conditions}
              onChange={(conditions) =>
                setStageValue({ ...stageValue, conditions })
              }
            />
            <div className="flex flex-wrap items-center gap-3">
              {controls}
              {stage && canEdit && (
                <ConfirmAction
                  locale={locale}
                  label={t.remove}
                  disabled={busy}
                  onConfirm={() =>
                    save(
                      {
                        ...removeStep(
                          doc,
                          stage.steps.map((s) => s.id),
                        ),
                        stages: removeStep(
                          doc,
                          stage.steps.map((s) => s.id),
                        ).stages.filter((s) => s.id !== stageId),
                      },
                      () => router.replace(path + '/stages'),
                    )
                  }
                />
              )}
            </div>
          </form>
        </Card>
        {stage && (
          <>
            <OrderControls
              locale={locale}
              busy={busy || !canEdit}
              index={doc.stages.indexOf(stage)}
              length={doc.stages.length}
              onMove={(to) => {
                const stages = [...doc.stages],
                  from = stages.indexOf(stage);
                [stages[from], stages[to]] = [stages[to], stages[from]];
                save({ ...doc, stages }, () => {});
              }}
            />
            <ResourceList
              locale={locale}
              title={t.steps}
              endpoint={`/admin/roadmaps/${id}/stages/${stageId}/steps/list`}
              basePath={`${path}/stages/${stageId}/steps`}
              create={canEdit}
              columns={[{ key: 'title', label: t.titleLabel }]}
            />
          </>
        )}
      </div>
    );
  if (view === 'source')
    return (
      <Card className="p-5">
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            save(
              {
                ...doc,
                sources: existingSource
                  ? doc.sources.map((s) => (s.id === itemId ? source : s))
                  : [...doc.sources, source],
              },
              () => router.replace(path + '/sources'),
            );
          }}
        >
          <Label className="grid gap-2">
            {t.sourceTitle}
            <Input
              required
              minLength={2}
              maxLength={180}
              value={source.title}
              onChange={(e) => setSource({ ...source, title: e.target.value })}
            />
          </Label>
          <Label className="grid gap-2">
            {t.url}
            <Input
              type="url"
              required
              pattern="https://.*"
              maxLength={1000}
              value={source.url}
              onChange={(e) =>
                setSource({ ...source, url: e.target.value, verifiedOn: null })
              }
            />
          </Label>
          <Label className="grid gap-2">
            {t.verifiedOn}
            <Input
              type="date"
              value={source.verifiedOn ?? ''}
              onChange={(e) =>
                setSource({ ...source, verifiedOn: e.target.value || null })
              }
            />
            <span className="text-sm font-normal text-muted-foreground">
              {t.dateHelp}
            </span>
          </Label>
          <div className="flex flex-wrap items-center gap-3">
            {controls}
            {existingSource && canEdit && (
              <ConfirmAction
                locale={locale}
                label={t.remove}
                disabled={busy}
                onConfirm={() =>
                  save(
                    {
                      ...doc,
                      sources: doc.sources.filter((s) => s.id !== itemId),
                      stages: doc.stages.map((s) => ({
                        ...s,
                        steps: s.steps.map((p) => ({
                          ...p,
                          sourceIds: p.sourceIds.filter(
                            (source) => source !== itemId,
                          ),
                          reviewed: false,
                        })),
                      })),
                    },
                    () => router.replace(path + '/sources'),
                  )
                }
              />
            )}
          </div>
        </form>
      </Card>
    );
  if (view === 'step')
    return (
      <div className="grid gap-4">
        <Card className="p-5">
          <form
            className="grid gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!stage) return;
              const fee =
                amount === ''
                  ? null
                  : {
                      amountMinor:
                        amount === '0' ? 0 : parsePriceAmount(amount, currency),
                      currency,
                      note: feeNote,
                    };
              if (fee?.amountMinor === null) {
                setLocalError(t.invalidFee);
                return;
              }
              save(
                {
                  ...doc,
                  stages: doc.stages.map((s) =>
                    s.id === stageId
                      ? {
                          ...s,
                          steps: existingStep
                            ? s.steps.map((p) =>
                                p.id === itemId ? { ...step, fee } : p,
                              )
                            : [...s.steps, { ...step, fee }],
                        }
                      : s,
                  ),
                },
                (result) =>
                  router.replace(
                    `${path}/stages/${stageId}/steps/${itemId === 'new' ? result.document.stages.find((s) => s.id === stageId)!.steps.at(-1)!.id : itemId}`,
                  ),
              );
            }}
          >
            {(['title', 'instructions', 'field', 'example'] as const).map(
              (key) => (
                <Label className="grid gap-2" key={key}>
                  {key === 'title'
                    ? t.titleLabel
                    : key === 'instructions'
                      ? t.description
                      : t[key]}
                  {key === 'instructions' || key === 'example' ? (
                    <Textarea
                      className="min-h-40"
                      maxLength={key === 'instructions' ? 12000 : 6000}
                      value={step[key]}
                      onChange={(e) =>
                        setStep({
                          ...step,
                          [key]: e.target.value,
                          reviewed: false,
                        })
                      }
                    />
                  ) : (
                    <Input
                      required={key === 'title'}
                      minLength={key === 'title' ? 2 : undefined}
                      maxLength={180}
                      value={step[key]}
                      onChange={(e) =>
                        setStep({
                          ...step,
                          [key]: e.target.value,
                          reviewed: false,
                        })
                      }
                    />
                  )}
                </Label>
              ),
            )}
            <Label className="grid gap-2">
              {t.officialUrl}
              <Input
                type="url"
                pattern="https://.*"
                value={step.officialUrl ?? ''}
                onChange={(e) =>
                  setStep({
                    ...step,
                    officialUrl: e.target.value || null,
                    reviewed: false,
                  })
                }
              />
            </Label>
            <Label className="flex items-center gap-2">
              <Checkbox
                checked={step.required}
                onCheckedChange={(checked) =>
                  setStep({ ...step, required: checked === true })
                }
              />
              {t.required}
            </Label>
            <ConditionsEditor
              locale={locale}
              value={step.conditions}
              onChange={(conditions) => setStep({ ...step, conditions })}
            />
            <Choices
              label={t.dependencies}
              value={step.dependsOn}
              options={doc.stages
                .flatMap((s) => s.steps)
                .filter((p) => p.id !== itemId)}
              onChange={(dependsOn) => setStep({ ...step, dependsOn })}
            />
            <Choices
              label={t.sources}
              value={step.sourceIds}
              options={doc.sources}
              onChange={(sourceIds) =>
                setStep({ ...step, sourceIds, reviewed: false })
              }
            />
            <StepMedia
              locale={locale}
              roadmapId={id}
              value={step.media}
              onChange={(media) => setStep({ ...step, media, reviewed: false })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Label className="grid gap-2">
                {t.fee}
                <Input
                  type="number"
                  min="0"
                  step={10 ** -currencyDigits(currency)}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Label>
              <Label className="grid gap-2">
                {t.currency}
                <FormSelect value={currency} onValueChange={setCurrency}>
                  {Intl.supportedValuesOf('currency').map((code) => (
                    <FormSelectOption value={code} key={code}>
                      {code}
                    </FormSelectOption>
                  ))}
                </FormSelect>
              </Label>
              <Label className="grid gap-2">
                {t.feeNote}
                <Input
                  maxLength={500}
                  value={feeNote}
                  onChange={(e) => setFeeNote(e.target.value)}
                />
              </Label>
              <Label className="grid gap-2">
                {t.deadline}
                <Input
                  type="date"
                  value={step.deadline ?? ''}
                  onChange={(e) =>
                    setStep({ ...step, deadline: e.target.value || null })
                  }
                />
              </Label>
            </div>
            <Label className="flex items-start gap-2">
              <Checkbox
                checked={step.reviewed}
                onCheckedChange={(checked) =>
                  setStep({ ...step, reviewed: checked === true })
                }
              />
              {t.reviewed}
            </Label>
            <div className="flex flex-wrap items-center gap-3">
              {controls}
              {existingStep && canEdit && (
                <ConfirmAction
                  locale={locale}
                  label={t.remove}
                  disabled={busy}
                  onConfirm={() =>
                    save(removeStep(doc, [existingStep.id]), () =>
                      router.replace(path + '/stages/' + stageId),
                    )
                  }
                />
              )}
            </div>
          </form>
        </Card>
        {existingStep && stage && (
          <OrderControls
            locale={locale}
            busy={busy || !canEdit}
            index={stage.steps.indexOf(existingStep)}
            length={stage.steps.length}
            onMove={(to) => {
              const steps = [...stage.steps],
                from = steps.indexOf(existingStep);
              [steps[from], steps[to]] = [steps[to], steps[from]];
              save(
                {
                  ...doc,
                  stages: doc.stages.map((s) =>
                    s.id === stageId ? { ...s, steps } : s,
                  ),
                },
                () => {},
              );
            }}
          />
        )}
      </div>
    );
  return (
    <div className="grid gap-5">
      <Card className="p-5">
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget),
              cycle = String(data.get('cycle') ?? '');
            save({
              ...doc,
              cycleIds: cycle
                ? [...new Set([...doc.cycleIds, cycle])]
                : doc.cycleIds,
            });
          }}
        >
          <Label className="grid gap-2">
            {t.titleLabel}
            <Input
              required
              minLength={3}
              maxLength={180}
              value={doc.title}
              onChange={(e) => setDoc({ ...doc, title: e.target.value })}
            />
          </Label>
          <Label className="grid gap-2">
            {t.summary}
            <Textarea
              maxLength={3000}
              value={doc.summary}
              onChange={(e) => setDoc({ ...doc, summary: e.target.value })}
            />
          </Label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Label className="grid gap-2">
              {t.language}
              <FormSelect
                value={doc.locale}
                onValueChange={(locale) =>
                  setDoc({ ...doc, locale: locale as Locale })
                }
              >
                <FormSelectOption value="en">English</FormSelectOption>
                <FormSelectOption value="am">አማርኛ</FormSelectOption>
              </FormSelect>
            </Label>
            <Label className="grid gap-2">
              {t.country}
              <FormSelect
                value={doc.country ?? ''}
                onValueChange={(country) =>
                  setDoc({ ...doc, country: country || null })
                }
              >
                <FormSelectOption value="">{t.anyCountry}</FormSelectOption>
                {locationOptions(locale).countries.map((c) => (
                  <FormSelectOption value={c.code} key={c.code}>
                    {c.name}
                  </FormSelectOption>
                ))}
              </FormSelect>
            </Label>
          </div>
          <Label className="grid gap-2">
            {t.university}
            <Input
              maxLength={160}
              value={doc.university}
              onChange={(e) => setDoc({ ...doc, university: e.target.value })}
            />
          </Label>
          <div className="grid gap-3">
            <h2 className="font-semibold">{t.scholarships}</h2>
            <RecordPicker
              locale={locale}
              endpoint="/admin/scholarships/list"
              name="cycle"
              emptyLabel={t.none}
              onValueChange={setPendingCycle}
            />
            <LinkedCycles
              locale={locale}
              id={id}
              ids={doc.cycleIds}
              onRemove={(cycle) =>
                setDoc({
                  ...doc,
                  cycleIds: doc.cycleIds.filter((c) => c !== cycle),
                })
              }
            />
            <p className="text-sm text-muted-foreground">{t.template}</p>
          </div>
          <div>{controls}</div>
        </form>
      </Card>
      {roadmap && (
        <Card className="grid gap-4 p-5">
          <p className="text-sm text-muted-foreground">
            {t[roadmap.state as 'draft'] ?? roadmap.state}
          </p>
          {dirty && (
            <p className="text-sm text-muted-foreground">{t.saveFirst}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {canEdit && (
              <>
                <ConfirmAction
                  locale={locale}
                  label={t.review}
                  disabled={busy || dirty}
                  onConfirm={() =>
                    actions.mutate({
                      action: 'review',
                      version: roadmap.version,
                    })
                  }
                />
                <Button
                  variant="outline"
                  disabled={busy || dirty}
                  onClick={() =>
                    actions.mutate(
                      { action: 'duplicate', version: roadmap.version },
                      { onSuccess: (r) => router.push(base + '/' + r.id) },
                    )
                  }
                >
                  {t.duplicate}
                </Button>
                {!roadmap.revision && (
                  <ConfirmAction
                    locale={locale}
                    label={t.delete}
                    disabled={busy}
                    onConfirm={() =>
                      actions.mutate(
                        { action: 'delete', version: roadmap.version },
                        { onSuccess: () => router.replace(base) },
                      )
                    }
                  />
                )}
              </>
            )}
            {account.publishRoadmaps && (
              <>
                <ConfirmAction
                  locale={locale}
                  label={t.publish}
                  disabled={busy || dirty || roadmap.state !== 'in_review'}
                  onConfirm={() =>
                    actions.mutate({
                      action: 'publish',
                      version: roadmap.version,
                    })
                  }
                />
                <ConfirmAction
                  locale={locale}
                  label={t.archive}
                  disabled={busy || dirty}
                  onConfirm={() =>
                    actions.mutate({
                      action: 'archive',
                      version: roadmap.version,
                    })
                  }
                />
              </>
            )}
          </div>
          {canEdit && (
            <div className="grid justify-items-start gap-2">
              <p className="text-sm text-muted-foreground">{t.aiHelp}</p>
              <ConfirmAction
                locale={locale}
                label={t.draftAi}
                description={t.aiHelp}
                disabled={busy || dirty}
                onConfirm={() => jobs.mutate('draft')}
              />
              <JobFeedback
                locale={locale}
                user={account.id}
                roadmap={id}
                job={jobs.data?.id}
              />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
function LinkedCycles({
  locale,
  id,
  ids,
  onRemove,
}: {
  locale: Locale;
  id: string;
  ids: string[];
  onRemove: (id: string) => void;
}) {
  const account = useAdminAccount(),
    links = useRoadmapLinks(id, account.id),
    t = roadmapMessages[locale];
  return (
    <div className="grid gap-2">
      {links.data
        ?.filter((link) => ids.includes(link.id))
        .map((link) => (
          <div
            key={link.id}
            className="flex items-center justify-between gap-2 rounded-xl bg-secondary/50 p-3 text-sm"
          >
            <span>{link.label}</span>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onRemove(link.id)}
            >
              {t.remove}
            </Button>
          </div>
        ))}
    </div>
  );
}
function OrderControls({
  locale,
  index,
  length,
  busy,
  onMove,
}: {
  locale: Locale;
  index: number;
  length: number;
  busy: boolean;
  onMove: (to: number) => void;
}) {
  const t = roadmapMessages[locale];
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        disabled={busy || index === 0}
        onClick={() => onMove(index - 1)}
      >
        {t.moveUp}
      </Button>
      <Button
        variant="outline"
        disabled={busy || index === length - 1}
        onClick={() => onMove(index + 1)}
      >
        {t.moveDown}
      </Button>
    </div>
  );
}
function StepMedia({
  locale,
  roadmapId,
  value,
  onChange,
}: {
  locale: Locale;
  roadmapId: string;
  value: Step['media'];
  onChange: (value: Step['media']) => void;
}) {
  return (
    <AttachmentsEditor
      locale={locale}
      value={value}
      onChange={onChange}
      roadmapId={roadmapId}
    />
  );
}
function SourceList({ locale, roadmap }: { locale: Locale; roadmap: Roadmap }) {
  const t = roadmapMessages[locale],
    account = useAdminAccount(),
    checks = useRoadmapSources(roadmap.id, account.id),
    jobs = useRoadmapJob(roadmap.id),
    tools = useRoadmapTools(roadmap.id, account.id),
    base = `/${locale}/admin/roadmaps/${roadmap.id}`;
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">{t.sourceHelp}</p>
      {account.editRoadmaps && (
        <Button
          className="w-fit"
          variant="outline"
          disabled={jobs.isPending}
          onClick={() => jobs.mutate('check-sources')}
        >
          {t.checkSources}
        </Button>
      )}
      <JobFeedback
        locale={locale}
        user={account.id}
        roadmap={roadmap.id}
        job={jobs.data?.id}
      />
      {(jobs.error || tools.error) && (
        <p role="alert" className="text-sm text-destructive">
          {jobs.error?.message || tools.error?.message}
        </p>
      )}
      {checks.data
        ?.filter((c) => c.changed || c.error)
        .map((c) => (
          <Card className="gap-3 p-4 text-sm" key={c.sourceId + c.url}>
            <Link
              className="font-medium text-primary"
              href={
                roadmap.draft.sources.some(
                  (s) => s.id === c.sourceId && s.url === c.url,
                )
                  ? base + '/sources/' + c.sourceId
                  : base + '/preview'
              }
            >
              {roadmap.draft.sources.find((s) => s.id === c.sourceId)?.title ??
                t.sources}
            </Link>
            <p>{c.error ? t.manual : t.changed}</p>
            <a
              className="break-all text-primary hover:underline"
              href={c.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {c.url}
            </a>
            {c.changed && c.digest && account.publishRoadmaps && (
              <ConfirmAction
                locale={locale}
                label={t.acknowledge}
                onConfirm={() =>
                  tools.mutate({
                    kind: 'acknowledge',
                    source: c.sourceId,
                    digest: c.digest!,
                  })
                }
              />
            )}
          </Card>
        ))}
      <ResourceList
        locale={locale}
        title={t.sources}
        endpoint={`/admin/roadmaps/${roadmap.id}/sources/list`}
        basePath={base + '/sources'}
        create={account.editRoadmaps}
        columns={[
          { key: 'title', label: t.sourceTitle },
          { key: 'verifiedOn', label: t.verifiedOn },
        ]}
      />
    </div>
  );
}
function MediaEditor({
  locale,
  roadmap,
  view,
  itemId,
}: {
  locale: Locale;
  roadmap: Roadmap;
  view: string;
  itemId?: string;
}) {
  const t = roadmapMessages[locale],
    account = useAdminAccount(),
    router = useRouter(),
    tools = useRoadmapTools(roadmap.id, account.id),
    media = useRoadmapMedia(roadmap.id, account.id, itemId),
    item = media.data,
    base = `/${locale}/admin/roadmaps/${roadmap.id}/media`;
  if (view === 'media')
    return (
      <ResourceList
        locale={locale}
        title={t.media}
        endpoint={`/admin/roadmaps/${roadmap.id}/media/list`}
        basePath={base}
        create={account.roadmapMedia}
        columns={[
          { key: 'title', label: t.titleLabel },
          { key: 'mime', label: t.file },
          { key: 'status', label: t.states },
        ]}
        valueLabels={t}
      />
    );
  return (
    <Card className="grid gap-4 p-5">
      {view === 'media-new' ? (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget),
              file = data.get('file');
            if (file instanceof File)
              tools.mutate(
                {
                  kind: 'upload',
                  file,
                  title: String(data.get('title')),
                  transcript: String(data.get('transcript')),
                },
                { onSuccess: () => router.replace(base) },
              );
          }}
        >
          <Label className="grid gap-2">
            {t.titleLabel}
            <Input name="title" required minLength={2} maxLength={180} />
          </Label>
          <Label className="grid gap-2">
            {t.file}
            <Input
              type="file"
              name="file"
              required
              accept="image/png,image/jpeg,application/pdf,video/mp4,video/webm"
            />
            <span className="text-sm font-normal text-muted-foreground">
              {t.uploadHelp}
            </span>
          </Label>
          <Label className="grid gap-2">
            {t.transcript}
            <Textarea name="transcript" maxLength={20000} />
          </Label>
          <Button
            className="w-fit"
            disabled={!account.roadmapMedia || tools.isPending}
          >
            {t.upload}
          </Button>
        </form>
      ) : item ? (
        <>
          <h2 className="text-xl font-semibold">{item.title}</h2>
          <p className="text-sm">{t[item.status as 'ready'] ?? t.processing}</p>
          {item.error && (
            <p role="alert" className="text-sm text-destructive">
              {item.error}
            </p>
          )}
          {item.status === 'ready' && (
            <MediaView
              locale={locale}
              user={account.id}
              attachment={{
                mediaId: item.id,
                alt: item.title,
                caption: '',
                annotations: [],
              }}
            />
          )}
          <p className="text-sm text-muted-foreground">{t.mediaInUse}</p>
          {account.roadmapMedia && (
            <form
              className="grid gap-4"
              key={item.id + item.title + item.transcript}
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                tools.mutate({
                  kind: 'metadata',
                  media: item.id,
                  title: String(data.get('title')),
                  transcript: String(data.get('transcript')),
                });
              }}
            >
              <Label className="grid gap-2">
                {t.titleLabel}
                <Input
                  name="title"
                  required
                  minLength={2}
                  maxLength={180}
                  defaultValue={item.title}
                />
              </Label>
              <Label className="grid gap-2">
                {t.transcript}
                <Textarea
                  name="transcript"
                  maxLength={20000}
                  defaultValue={item.transcript}
                />
              </Label>
              <Button className="w-fit" disabled={tools.isPending}>
                {t.save}
              </Button>
            </form>
          )}
          {account.roadmapMedia && (
            <div className="flex flex-wrap gap-2">
              {(item.status === 'pending' ||
                (item.status === 'scanning' && item.error)) && (
                <Button
                  variant="outline"
                  disabled={tools.isPending}
                  onClick={() =>
                    tools.mutate({ kind: 'retry', media: item.id })
                  }
                >
                  {t.reloadMedia}
                </Button>
              )}
              <ConfirmAction
                locale={locale}
                label={t.remove}
                disabled={tools.isPending}
                onConfirm={() =>
                  tools.mutate(
                    { kind: 'delete', media: item.id },
                    { onSuccess: () => router.replace(base) },
                  )
                }
              />
            </div>
          )}
        </>
      ) : (
        <p role="status">{media.isPending ? t.processing : t.empty}</p>
      )}
      {tools.error && (
        <p role="alert" className="text-sm text-destructive">
          {tools.error.message}
        </p>
      )}
      {tools.isSuccess && (
        <p role="status" className="text-sm text-primary">
          {t.saved}
        </p>
      )}
    </Card>
  );
}
