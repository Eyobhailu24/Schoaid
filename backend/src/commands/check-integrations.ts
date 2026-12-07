import { integrationReadiness, providerCallbacks } from '../config/integrations.ts';

const integrations = integrationReadiness();
console.log(JSON.stringify({
  notice: 'Configuration checks only. Configured does not mean provider-verified. No credentials are printed and no provider requests are made.',
  integrations,
  callbacks: (() => { try { return providerCallbacks(); } catch { return 'Set a valid BETTER_AUTH_URL.'; } })(),
}, null, 2));
if (integrations.some(item => item.status === 'invalid')) process.exitCode = 1;
