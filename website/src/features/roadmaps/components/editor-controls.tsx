'use client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormSelect, FormSelectOption } from '@/components/ui/form-select';
import { Checkbox } from '@/components/ui/checkbox';
import { RecordPicker } from '@/features/admin/components/record-picker';
import { CountryMultiSelect } from '@/features/admin/components/country-multi-select';
import { locationOptions } from '@/features/account/location-options';
import { roadmapMessages } from '@/i18n/roadmaps';
import type { Locale } from '@/i18n/messages';
import type { Condition, Attachment } from '../types';
export function ConditionsEditor({
  locale,
  value,
  onChange,
}: {
  locale: Locale;
  value: Condition[];
  onChange: (value: Condition[]) => void;
}) {
  const t = roadmapMessages[locale],
    fields = [
      'citizenship',
      'residence',
      'degree',
      'funding',
      'visaType',
      'university',
    ] as const;
  const update = (i: number, patch: Partial<Condition>) =>
    onChange(value.map((c, n) => (n === i ? { ...c, ...patch } : c)));
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-semibold">{t.conditions}</legend>
      <p className="text-sm text-muted-foreground">{t.conditionHelp}</p>
      {value.map((condition, i) => (
        <div className="grid gap-3 rounded-xl bg-secondary/50 p-4" key={i}>
          <Label className="grid gap-2">
            {t.applicability}
            <FormSelect
              value={condition.field}
              onValueChange={(field) =>
                update(i, {
                  field: field as Condition['field'],
                  values:
                    field === 'degree'
                      ? ['master']
                      : field === 'funding'
                        ? ['full']
                        : field === 'citizenship' || field === 'residence'
                          ? ['ET']
                          : [],
                })
              }
            >
              {fields.map((f) => (
                <FormSelectOption key={f} value={f}>
                  {t[f]}
                </FormSelectOption>
              ))}
            </FormSelect>
          </Label>
          {condition.field === 'citizenship' ||
          condition.field === 'residence' ? (
            <CountryMultiSelect
              locale={locale}
              options={locationOptions(locale).countries}
              value={condition.values}
              onChange={(values) => update(i, { values })}
              max={30}
              ariaLabel={t[condition.field]}
              emptyLabel={t.chooseValue}
            />
          ) : condition.field === 'degree' || condition.field === 'funding' ? (
            <Choices
              label={t[condition.field]}
              options={(condition.field === 'degree'
                ? (['bachelor', 'master', 'doctorate'] as const)
                : (['full', 'partial', 'self'] as const)
              ).map((id) => ({ id, title: t[id] }))}
              value={condition.values}
              onChange={(values) => update(i, { values })}
            />
          ) : (
            <Label className="grid gap-2">
              {t.values}
              <Input
                required
                value={condition.values.join(', ')}
                onChange={(e) =>
                  update(i, {
                    values: e.target.value.split(',').map((v) => v.trim()),
                  })
                }
              />
            </Label>
          )}
          <Button
            type="button"
            variant="ghost"
            className="w-fit"
            onClick={() => onChange(value.filter((_, n) => n !== i))}
          >
            {t.remove}
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        disabled={value.length >= 6}
        onClick={() =>
          onChange([...value, { field: 'citizenship', values: ['ET'] }])
        }
      >
        {t.addCondition}
      </Button>
    </fieldset>
  );
}
export function Choices({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: string; title: string }[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-semibold">{label}</legend>
      {options.map((option) => (
        <Label key={option.id} className="flex items-start gap-2 text-sm">
          <Checkbox
            checked={value.includes(option.id)}
            onCheckedChange={(checked) =>
              onChange(
                checked
                  ? [...value, option.id]
                  : value.filter((id) => id !== option.id),
              )
            }
          />
          {option.title}
        </Label>
      ))}
    </fieldset>
  );
}
export function AttachmentsEditor({
  locale,
  value,
  roadmapId,
  endpoint,
  onChange,
}: {
  locale: Locale;
  value: Attachment[];
  roadmapId?: string;
  endpoint?:string;
  onChange: (value: Attachment[]) => void;
}) {
  const t = roadmapMessages[locale];
  const change = (i: number, patch: Partial<Attachment>) =>
    onChange(value.map((v, n) => (n === i ? { ...v, ...patch } : v)));
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-2 font-semibold">{t.media}</legend>
      {value.map((m, i) => (
        <div className="grid gap-3 rounded-xl bg-secondary/50 p-4" key={i}>
          <div className="grid gap-2">
            <Label>{t.media}</Label>
            <RecordPicker
              key={m.mediaId}
              locale={locale}
              endpoint={endpoint??`/admin/roadmaps/${roadmapId}/media/list?status=ready`}
              name={'attachment-' + i}
              required
              initial={
                m.mediaId
                  ? { id: m.mediaId, label: m.alt || t.media }
                  : undefined
              }
              onValueChange={(mediaId) => change(i, { mediaId })}
            />
          </div>
          <Label className="grid gap-2">
            {t.alt}
            <Input
              required
              minLength={2}
              maxLength={500}
              value={m.alt}
              onChange={(e) => change(i, { alt: e.target.value })}
            />
          </Label>
          <Label className="grid gap-2">
            {t.caption}
            <Input
              maxLength={1000}
              value={m.caption}
              onChange={(e) => change(i, { caption: e.target.value })}
            />
          </Label>
          <p className="text-sm text-muted-foreground">{t.annotationHelp}</p>
          {m.annotations.map((a, n) => (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" key={n}>
              <Label className="col-span-2 grid gap-2 sm:col-span-5">
                {t.titleLabel}
                <Input
                  required
                  value={a.label}
                  maxLength={180}
                  onChange={(e) =>
                    change(i, {
                      annotations: m.annotations.map((b, k) =>
                        k === n ? { ...b, label: e.target.value } : b,
                      ),
                    })
                  }
                />
              </Label>
              {(['x', 'y', 'width', 'height'] as const).map((key) => (
                <Label className="grid gap-2" key={key}>
                  {t[key]}
                  <Input
                    type="number"
                    required
                    min={key === 'width' || key === 'height' ? 0.1 : 0}
                    max={100}
                    step="any"
                    value={a[key]}
                    onChange={(e) =>
                      change(i, {
                        annotations: m.annotations.map((b, k) =>
                          k === n ? { ...b, [key]: Number(e.target.value) } : b,
                        ),
                      })
                    }
                  />
                </Label>
              ))}
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  change(i, {
                    annotations: m.annotations.filter((_, k) => k !== n),
                  })
                }
              >
                {t.remove}
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={m.annotations.length >= 20}
              onClick={() =>
                change(i, {
                  annotations: [
                    ...m.annotations,
                    { label: '', x: 5, y: 5, width: 30, height: 15 },
                  ],
                })
              }
            >
              {t.addAnnotation}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onChange(value.filter((_, n) => n !== i))}
            >
              {t.remove}
            </Button>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        disabled={value.length >= 12}
        onClick={() =>
          onChange([
            ...value,
            { mediaId: '', alt: '', caption: '', annotations: [] },
          ])
        }
      >
        {t.attach}
      </Button>
    </fieldset>
  );
}
