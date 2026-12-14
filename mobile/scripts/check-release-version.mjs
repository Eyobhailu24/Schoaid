import { readFileSync } from 'node:fs';
const version = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo
  .version;
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))
  throw new Error('Set a stable app version such as 1.0.0 in mobile/app.json.');
if (process.env.GITHUB_EVENT_NAME === 'push' && process.env.RELEASE_TAG !== 'mobile-v' + version)
  throw new Error('Release tag must match mobile/app.json version.');
console.log('Release version ' + version);
