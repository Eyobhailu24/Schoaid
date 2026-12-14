import { parseArgs } from 'node:util';
import { runEas } from './eas-cli.mjs';
const { values } = parseArgs({
  options: { distribution: { type: 'string' }, message: { type: 'string' } },
});
if (!['direct', 'store'].includes(values.distribution))
  throw new Error('Choose --distribution direct or store.');
runEas(
  [
    'update',
    '--channel',
    values.distribution,
    '--platform',
    values.distribution === 'direct' ? 'android' : 'all',
    '--environment',
    values.distribution === 'direct' ? 'preview' : 'production',
    '--message',
    values.message ?? 'Schoaid app update',
    '--non-interactive',
  ],
  { env: { ...process.env, APP_DISTRIBUTION: values.distribution } },
);
