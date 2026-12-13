import { writeFile } from 'node:fs/promises';

// Fetch the public API contract; projects never import one another's source.
const base = new URL(process.argv[2] ?? process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000');
if (!['http:', 'https:'].includes(base.protocol)) throw new Error('Expected an HTTP API origin.');
const response = await fetch(new URL('/api/v1/openapi.json', base), {
  signal: AbortSignal.timeout(15000),
});
if (!response.ok) throw new Error(`OpenAPI request failed (${response.status}).`);
const document = await response.json();
if (!document.paths || !document.openapi) throw new Error('Invalid OpenAPI document.');
const contracts = {};
for (const [path, methods] of Object.entries(document.paths)) {
  for (const [method, operation] of Object.entries(methods)) {
    const schema = operation?.requestBody?.content?.['application/json']?.schema;
    if (schema) contracts[method.toUpperCase() + ' ' + path] = schema;
  }
}
if (Object.keys(contracts).length < 1) throw new Error('No request contracts found.');
await writeFile(
  new URL('../src/features/admin/api-contracts.json', import.meta.url),
  JSON.stringify(contracts) + '\n',
  'utf8',
);
console.log(`Updated ${Object.keys(contracts).length} mobile-owned API input contracts.`);
