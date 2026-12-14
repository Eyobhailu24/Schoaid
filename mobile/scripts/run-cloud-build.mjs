import { parseArgs } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { runEas } from './eas-cli.mjs';
const { values } = parseArgs({
  options: {
    platform: { type: 'string' },
    profile: { type: 'string' },
    result: { type: 'string' },
  },
});
if (
  !['android', 'ios'].includes(values.platform) ||
  !['direct', 'store'].includes(values.profile) ||
  (values.platform === 'ios' && values.profile === 'direct')
)
  throw new Error('Choose android/direct, android/store, or ios/store.');
const output = runEas(
  [
    'build',
    '--platform',
    values.platform,
    '--profile',
    values.profile,
    '--wait',
    '--non-interactive',
    '--json',
  ],
  { capture: true },
);
const parsed = JSON.parse(output),
  build = Array.isArray(parsed) ? parsed[0] : parsed;
if (build.status !== 'FINISHED' || !build.id) throw new Error('Build did not finish successfully.');
const file = path.resolve(
  values.result ?? '.expo/' + values.platform + '-' + values.profile + '.json',
);
await mkdir(path.dirname(file), { recursive: true });
await writeFile(
  file,
  JSON.stringify({ id: build.id, platform: values.platform, profile: values.profile }) + '\n',
);
console.log('Completed ' + values.platform + ' ' + values.profile + ' build ' + build.id);
