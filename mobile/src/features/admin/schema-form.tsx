import { mediaMessages } from '../../i18n/media';
import { DateField } from '../../components/ui/date-field';
import { createContext, useContext, useState } from 'react';
import { Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Action, Card, Field, Notice, useStyles } from '../../components/ui/elements';
import { Select, type Option } from '../../components/ui/select';
import { Toggle } from '../../components/ui/toggle';
import { useRemote } from '../../lib/query/remote';
import { api } from '../../lib/api/client';
import { useLocale } from '../../lib/query/provider';
import { countryOptions } from '../../i18n/locations';
import { common } from '../../i18n/common';
import { adminLabel } from './labels';
import {
  cleanInput,
  concrete,
  defaults,
  schemaFor,
  validationErrors,
  type Data,
  type Schema,
} from './schema';
import { RecordPicker } from './record-picker';
import { currencyOptions } from '../../i18n/currencies';
import { currencyDigits, parsePriceAmount } from './price-format';
const RecordContext = createContext<{
  paths: Record<string, string>;
  labels: Record<string, string>;
  currency?: string;
}>({ paths: {}, labels: {} });
type LocalOptions = Record<string, Option[]>;
const hidden = new Set(['id', 'code', 'slug', 'version', 'key']);
export function SchemaForm({
  method,
  path,
  contractPath = path,
  initial = {},
  schema: override,
  prepare,
  onSuccess,
  localOptions,
  recordPaths = {},
  recordLabels = {},
  locked = [],
}: {
  method: string;
  path: string;
  contractPath?: string;
  initial?: Data;
  schema?: Schema;
  prepare?: (value: Data) => Data;
  onSuccess?: (result: Data, input: Data) => void;
  localOptions?: LocalOptions;
  recordPaths?: Record<string, string>;
  recordLabels?: Record<string, string>;
  locked?: string[];
}) {
  const { locale } = useLocale(),
    t = common[locale],
    schema = override ?? schemaFor(method, contractPath),
    client = useQueryClient();
  const [value, setValue] = useState<Data>(() => ({ ...(defaults(schema) as Data), ...initial })),
    [invalid, setInvalid] = useState<string[]>([]);
  const write = useMutation({
    mutationFn: (body: Data) =>
      api<Data>(path, {
        method,
        body: JSON.stringify(
          prepare
            ? cleanInput(schemaFor(method, contractPath), prepare(body))
            : cleanInput(schema, body),
        ),
      }),
    onSuccess: async (result, input) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['account'] }),
        client.invalidateQueries({ queryKey: ['public'] }),
      ]);
      onSuccess?.(result, input);
    },
  });
  return (
    <RecordContext.Provider
      value={{
        paths: recordPaths,
        labels: recordLabels,
        currency: typeof value.currency === 'string' ? value.currency : undefined,
      }}
    >
      <View style={{ gap: 16 }}>
        <ObjectFields
          schema={schema}
          value={value}
          onChange={setValue}
          localOptions={localOptions}
          locked={locked}
        />
        {invalid.length > 0 && (
          <Notice
            error={
              t.required +
              ': ' +
              invalid
                .map((x) =>
                  x
                    .split('.')
                    .map((p) => adminLabel(locale, p))
                    .join(' / '),
                )
                .join(', ')
            }
          />
        )}
        <Action
          label={t.save}
          disabled={write.isPending}
          onPress={() => {
            const errors = validationErrors(schema, value);
            setInvalid(errors);
            if (!errors.length) write.mutate(value);
          }}
        />
        <Notice error={write.error} success={write.isSuccess ? t.saved : undefined} />
      </View>
    </RecordContext.Provider>
  );
}
export function ObjectFields({
  schema,
  value,
  onChange,
  localOptions,
  locked = [],
}: {
  schema: Schema;
  value: Data;
  onChange: (value: Data) => void;
  localOptions?: LocalOptions;
  locked?: string[];
}) {
  const s = concrete(schema, value);
  return (
    <>
      {Object.entries(s.properties ?? {})
        .filter(
          ([key, child]) =>
            !hidden.has(key) && !(child.const !== undefined && typeof child.const !== 'boolean'),
        )
        .map(([key, child]) => (
          <FormField
            key={key}
            name={key}
            schema={child}
            value={value[key]}
            parent={value}
            required={s.required?.includes(key) ?? false}
            onChange={(next) => onChange({ ...value, [key]: next })}
            localOptions={localOptions}
            locked={locked.includes(key)}
          />
        ))}
    </>
  );
}
function FormField({
  name,
  schema,
  value,
  parent,
  required,
  onChange,
  localOptions,
  locked = false,
}: {
  name: string;
  schema: Schema;
  value: unknown;
  parent: Data;
  required: boolean;
  onChange: (value: unknown) => void;
  localOptions?: LocalOptions;
  locked?: boolean;
}) {
  const bindings = useContext(RecordContext),
    { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    label = adminLabel(locale, name),
    definition = concrete(schema, value),
    nullable = !!schema.anyOf?.some((x) => x.type === 'null'),
    type = definition.type;
  if (locked)
    return value === null || value === undefined ? null : (
      <View>
        <Text style={s.label}>{label}</Text>
        <Text style={s.body}>{String(value)}</Text>
      </View>
    );
  const current = value ?? defaults(definition),
    options = definition.enum?.map((x) => ({
      value: String(x),
      label: adminLabel(locale, String(x)),
    }));
  if(name==='media'&&!bindings.paths.mediaId)return <Text style={s.body}>{mediaMessages[locale].saveFirst}</Text>;
  if (definition.format === 'date' || definition.format === 'date-time')
    return (
      <DateField
        label={label}
        value={value as string | undefined}
        dateTime={definition.format === 'date-time'}
        optional={!required || nullable}
        onChange={(x) => onChange(x ?? (nullable ? null : undefined))}
      />
    );
  if (name === 'permissions')
    return <Permissions value={(value as string[]) ?? []} onChange={onChange} />;
  const recordPath: Record<string, string> = {
    planCode: '/admin/billing/plans/list',
    orderId: '/admin/billing/orders/list',
    assignedTo: '/admin/reviews/reviewers',
    cycleId: '/admin/scholarships/list',
    cycleIds: '/admin/scholarships/list',
    userId: '/admin/access/users',
    ...bindings.paths,
  };
  if (recordPath[name])
    return (
      <RecordPicker
        label={label}
        path={recordPath[name]}
        multiple={type === 'array'}
        value={value}
        initialLabels={{
          ...bindings.labels,
          ...(typeof value === 'string'
            ? {
                [value]: String(
                  parent.assignedName ??
                    parent.cycleTitle ??
                    parent.planName ??
                    (value === 'premium' ? t.premium : (bindings.labels[value] ?? t.choose)),
                ),
              }
            : {}),
        }}
        onChange={onChange}
      />
    );
  if (localOptions?.[name])
    return (
      <Select
        label={label}
        value={(value as string | string[]) ?? (type === 'array' ? [] : '')}
        multiple={type === 'array'}
        options={localOptions[name]}
        onChange={onChange}
      />
    );
  if (type === 'object') {
    if (!required && !value)
      return (
        <Action
          label={t.add + ' ' + label}
          outline
          onPress={() =>
            onChange(
              defaults({ ...definition, required: Object.keys(definition.properties ?? {}) }),
            )
          }
        />
      );
    return (
      <Card>
        <Text style={s.label}>{label}</Text>
        <ObjectFields
          schema={definition}
          value={(current as Data) ?? {}}
          onChange={onChange}
          localOptions={localOptions}
        />
        {!required && (
          <Action label={t.remove} outline onPress={() => onChange(nullable ? null : undefined)} />
        )}
      </Card>
    );
  }
  if (
    type === 'array' &&
    name === 'values' &&
    ['citizenship', 'residence', 'degree', 'funding'].includes(String(parent.field))
  ) {
    const options =
      parent.field === 'citizenship' || parent.field === 'residence'
        ? countryOptions(locale)
        : (parent.field === 'degree'
            ? ['bachelor', 'master', 'doctorate']
            : ['full', 'partial', 'self']
          ).map((x) => ({ value: x, label: adminLabel(locale, x) }));
    return (
      <Select
        label={label}
        multiple
        value={Array.isArray(value) ? (value as string[]) : []}
        options={options}
        onChange={onChange}
      />
    );
  }
  if (type === 'array') {
    const item = concrete(definition.items ?? {}, undefined),
      items = Array.isArray(current) ? current : [];
    if (item.enum || ['country', 'citizenships', 'education'].includes(name)) {
      const opts =
        item.enum?.map((x) => ({ value: String(x), label: adminLabel(locale, String(x)) })) ??
        countryOptions(locale);
      return (
        <Select
          label={label}
          multiple
          value={items as string[]}
          options={opts}
          onChange={onChange}
        />
      );
    }
    return (
      <View style={{ gap: 12 }}>
        <Text style={s.label}>{label}</Text>
        {items.map((entry, i) => (
          <Card key={i}>
            {item.type === 'object' ? (
              <ObjectFields
                schema={item}
                value={entry as Data}
                onChange={(x) => onChange(items.map((v, n) => (n === i ? x : v)))}
                localOptions={localOptions}
              />
            ) : (
              <FormField
                name={name === 'sources' ? 'url' : name}
                schema={item}
                value={entry}
                parent={parent}
                required
                onChange={(x) => onChange(items.map((v, n) => (n === i ? x : v)))}
                localOptions={localOptions}
              />
            )}
            <View style={s.row}>
              <Action
                label={t.remove}
                outline
                compact
                onPress={() => onChange(items.filter((_, n) => n !== i))}
              />
              {i > 0 && (
                <Action
                  label={t.moveUp}
                  outline
                  compact
                  onPress={() => {
                    const next = [...items];
                    [next[i - 1], next[i]] = [next[i], next[i - 1]];
                    onChange(next);
                  }}
                />
              )}
            </View>
          </Card>
        ))}
        <Action
          label={t.addItem}
          outline
          disabled={items.length >= (definition.maxItems ?? 100)}
          onPress={() => onChange([...items, defaults(item) ?? ''])}
        />
      </View>
    );
  }
  if (type === 'boolean' || typeof definition.const === 'boolean')
    return <Toggle label={label} value={Boolean(value)} onChange={onChange} />;
  if (options)
    return (
      <Select
        label={label}
        value={String(current ?? '')}
        options={required ? options : [{ value: '', label: t.none }, ...options]}
        onChange={(x) =>
          onChange(
            x === ''
              ? nullable
                ? null
                : undefined
              : type === 'number' || type === 'integer'
                ? Number(x)
                : x,
          )
        }
      />
    );
  if (['country', 'market', 'citizenship', 'residence'].includes(name))
    return (
      <Select
        label={label}
        value={String(value ?? '')}
        options={[
          ...(!required || nullable ? [{ value: '', label: t.all }] : []),
          ...countryOptions(locale),
        ]}
        onChange={(x) => onChange(x === '' ? (nullable ? null : undefined) : x)}
      />
    );
  if (name === 'currency')
    return (
      <Select
        label={label}
        value={String(value ?? '')}
        options={currencyOptions(locale)}
        onChange={onChange}
      />
    );
  if (name === 'locale')
    return (
      <Select
        label={label}
        value={String(current ?? locale)}
        options={[
          { value: 'en', label: t.english },
          { value: 'am', label: t.amharic },
        ]}
        onChange={onChange}
      />
    );
  if (name === 'amount' || name === 'amountMinor')
    return (
      <MoneyField
        minimum={definition.minimum ?? 1}
        maximum={definition.maximum ?? 100000000}
        label={label}
        key={String(parent.currency ?? bindings.currency)}
        currency={String(parent.currency ?? bindings.currency ?? 'USD')}
        value={value}
        onChange={onChange}
      />
    );
  const number = type === 'integer' || type === 'number',
    money = (name === 'amount' || name === 'amountMinor') && typeof parent.currency === 'string',
    digits = money
      ? (new Intl.NumberFormat('en', {
          style: 'currency',
          currency: parent.currency as string,
        }).resolvedOptions().maximumFractionDigits ?? 2)
      : 0;
  return (
    <Field
      label={label + (required ? ' *' : '')}
      editable={!locked}
      value={
        value === undefined || value === null
          ? ''
          : String(money ? Number(value) / 10 ** digits : value)
      }
      onChangeText={(x) =>
        onChange(
          x === ''
            ? nullable
              ? null
              : undefined
            : number
              ? Number(x) * (money ? 10 ** digits : 1)
              : x,
        )
      }
      keyboardType={
        number ? 'decimal-pad' : definition.format === 'email' ? 'email-address' : 'default'
      }
      autoCapitalize={
        number ||
        definition.format === 'email' ||
        definition.format === 'uri' ||
        definition.format === 'url' ||
        name === 'password'
          ? 'none'
          : 'sentences'
      }
      secureTextEntry={name.toLowerCase().includes('password')}
      maxLength={definition.maxLength}
      multiline={!number && (definition.maxLength ?? 0) >= 500}
      placeholder={
        definition.format === 'date'
          ? 'YYYY-MM-DD'
          : definition.format === 'date-time'
            ? 'YYYY-MM-DDTHH:mm:ssZ'
            : undefined
      }
    />
  );
}
function Permissions({ value, onChange }: { value: string[]; onChange: (value: unknown) => void }) {
  const { locale } = useLocale(),
    t = common[locale],
    q = useRemote<{ permissions: { code: string; label: string; description: string }[] }>(
      '/admin/access',
    );
  return (
    <>
      <Select
        label={t.permissions}
        value={value}
        multiple
        options={q.data?.permissions.map((x) => ({ value: x.code, label: x.label })) ?? []}
        onChange={onChange}
      />
      <Notice error={q.error} />
    </>
  );
}

function MoneyField({
  label,
  currency,
  value,
  onChange,
  minimum,
  maximum,
}: {
  label: string;
  currency: string;
  value: unknown;
  onChange: (value: unknown) => void;
  minimum: number;
  maximum: number;
}) {
  const [input, setInput] = useState(
    value === null || value === undefined
      ? ''
      : String(Number(value) / 10 ** currencyDigits(currency)),
  );
  return (
    <Field
      label={label + ' (' + currency + ')'}
      value={input}
      keyboardType="decimal-pad"
      onChangeText={(text) => {
        setInput(text);
        onChange(
          text === '' ? undefined : (parsePriceAmount(text, currency, maximum, minimum) ?? NaN),
        );
      }}
    />
  );
}
