import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
export function runEas(args, { capture = false, env = process.env } = {}) {
  const candidates = [
    ...(process.env.npm_execpath
      ? [path.join(path.dirname(process.env.npm_execpath), 'npx-cli.js')]
      : []),
    path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js'),
    path.resolve(path.dirname(process.execPath), '../lib/node_modules/npm/bin/npx-cli.js'),
  ];
  const cli = candidates.find(existsSync);
  const command = cli ? process.execPath : 'npx',
    parameters = cli
      ? [cli, '--yes', 'eas-cli@28.3.1', ...args]
      : ['--yes', 'eas-cli@28.3.1', ...args];
  if (!cli && process.platform === 'win32')
    throw new Error('Run this command through npm run so the npm CLI can be located.');
  const result = spawnSync(command, parameters, {
    env,
    encoding: 'utf8',
    windowsHide: true,
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    maxBuffer: 8 * 1024 * 1024,
  });
  if (result.status !== 0)
    throw new Error(
      'Expo command failed' +
        (result.status === null ? ': ' + result.error?.message : ': exit ' + result.status),
    );
  return result.stdout ?? '';
}
