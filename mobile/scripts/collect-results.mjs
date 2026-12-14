import { readdir, readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const folder = process.argv[2];
if (!folder) throw new Error('Specify the build-result folder.');
const files = await readdir(folder),
  ids = [];
for (const file of files.filter((f) => f.endsWith('.json'))) {
  const data = JSON.parse(await readFile(path.join(folder, file), 'utf8'));
  if (/^[a-f0-9-]{36}$/i.test(data.id)) ids.push(data.id);
}
if (!ids.length) throw new Error('No successful builds were collected.');
const result = spawnSync(
  process.execPath,
  [
    fileURLToPath(new URL('./collect-builds.mjs', import.meta.url)),
    ...ids.flatMap((id) => ['--build', id]),
  ],
  { stdio: 'inherit', env: process.env, windowsHide: true },
);
process.exitCode = result.status ?? 1;
