import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const root = process.argv[2];
if (!root) throw new Error('Specify the release folder.');
if (!process.env.DATABASE_URL)
  throw new Error('Configure RELEASE_DATABASE_URL in the release workflow secrets.');
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (!entry.isDirectory() || !/^\d+\.\d+\.\d+$/.test(entry.name)) continue;
  const result = spawnSync(
    process.execPath,
    [
      '--env-file-if-exists=.env',
      'src/commands/publish-mobile-release.ts',
      '--manifest',
      path.join(root, entry.name, 'release.json'),
      ...(process.env.IOS_INSTALL_URL ? ['--ios-url', process.env.IOS_INSTALL_URL] : []),
      ...(process.env.GOOGLE_PLAY_URL ? ['--google-play-url', process.env.GOOGLE_PLAY_URL] : []),
    ],
    { stdio: 'inherit', env: process.env, windowsHide: true },
  );
  if (result.status !== 0) throw new Error('Release publication failed for ' + entry.name);
}
