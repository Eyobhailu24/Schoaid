import contracts from './api-contracts.json';
export type Data = Record<string, unknown>;
export type Schema = {
  type?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: unknown[];
  const?: unknown;
  default?: unknown;
  anyOf?: Schema[];
  oneOf?: Schema[];
  format?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  pattern?: string;
};
export function schemaFor(method: string, path: string): Schema {
  const normalized = (value: string) => value.replace(/:[A-Za-z]+|\{[^}]+\}/g, '{}');
  const key = Object.keys(contracts).find(
    (x) => normalized(x) === method.toUpperCase() + ' ' + normalized(path),
  );
  return key
    ? (contracts as unknown as Record<string, Schema>)[key]
    : { type: 'object', properties: {} };
}
export function concrete(schema: Schema, value: unknown): Schema {
  const choices = schema.oneOf ?? schema.anyOf;
  if (!choices) return schema;
  if (choices.every((x) => x.const !== undefined))
    return { type: choices[0].type, enum: choices.map((x) => x.const) };
  return (
    choices.find(
      (x) =>
        x.type !== 'null' &&
        x.properties &&
        Object.entries(x.properties).every(
          ([key, s]) => s.const === undefined || (value as Data | undefined)?.[key] === s.const,
        ),
    ) ??
    choices.find((x) => x.type !== 'null') ??
    schema
  );
}
export function defaults(schema: Schema): unknown {
  const s = concrete(schema, undefined);
  if (s.default !== undefined) return s.default;
  if (s.const !== undefined) return s.const;
  if (schema.anyOf?.some((x) => x.type === 'null')) return null;
  if (s.type === 'object')
    return Object.fromEntries(
      Object.entries(s.properties ?? {})
        .filter(([k, v]) => s.required?.includes(k) || v.default !== undefined)
        .map(([k, v]) => [k, defaults(v)]),
    );
  if (s.type === 'array') return [];
  if (s.type === 'boolean') return false;
  if (s.type === 'string' && !s.minLength && !s.enum && !s.format && !s.pattern) return '';
  return undefined;
}
export function cleanInput(schema: Schema, value: unknown): unknown {
  const s = concrete(schema, value);
  if (value === null || value === undefined) return value;
  if (s.type === 'object')
    return Object.fromEntries(
      Object.entries(s.properties ?? {})
        .filter(([key]) => (value as Data)[key] !== undefined)
        .map(([key, v]) => [key, cleanInput(v, (value as Data)[key])]),
    );
  if (s.type === 'array' && Array.isArray(value))
    return value.map((x) => cleanInput(s.items ?? {}, x));
  return value;
}
export function validationErrors(schema: Schema, value: unknown, path = ''): string[] {
  const s = concrete(schema, value);
  if (value === undefined || value === null) return [];
  if (s.type === 'object') {
    const data = value as Data;
    return [
      ...(s.required ?? [])
        .filter(
          (k) =>
            data[k] === undefined ||
            (data[k] === null && !s.properties?.[k]?.anyOf?.some((x) => x.type === 'null')),
        )
        .map((k) => path + k),
      ...Object.entries(s.properties ?? {}).flatMap(([key, child]) =>
        validationErrors(child, data[key], path + key + '.'),
      ),
    ];
  }
  if (s.type === 'array' && Array.isArray(value))
    return [
      ...(value.length < (s.minItems ?? 0) || value.length > (s.maxItems ?? Infinity)
        ? [path.slice(0, -1)]
        : []),
      ...value.flatMap((x, i) => validationErrors(s.items ?? {}, x, path + i + '.')),
    ];
  if (s.type === 'number' || s.type === 'integer')
    return typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < (s.minimum ?? -Infinity) ||
      value > (s.maximum ?? Infinity) ||
      (s.type === 'integer' && !Number.isInteger(value))
      ? [path.slice(0, -1)]
      : [];
  if (s.const !== undefined && value !== s.const) return [path.slice(0, -1)];
  if (typeof value === 'string') {
    if (value.length < (s.minLength ?? 0) || value.length > (s.maxLength ?? Infinity))
      return [path.slice(0, -1)];
    if (s.pattern && !new RegExp(s.pattern).test(value)) return [path.slice(0, -1)];
    if (s.format === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return [path.slice(0, -1)];
  }
  return [];
}
