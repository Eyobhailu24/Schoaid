import { z } from 'zod';
const productMap = z.record(
  z.string().min(1).max(200),
  z.string().regex(/^[a-z][a-z0-9_-]{1,39}$/),
);
export function storeProducts(provider: 'apple' | 'google'): Record<string, string> {
  const raw =
    process.env[provider === 'apple' ? 'APPLE_STORE_PRODUCTS' : 'GOOGLE_PLAY_PRODUCTS']?.trim();
  if (!raw) return {};
  try {
    return productMap.parse(JSON.parse(raw));
  } catch {
    throw new Error('Invalid store product configuration.');
  }
}
export function storeEnvironment() {
  const raw = process.env.STORE_BILLING_ENVIRONMENT?.trim();
  if (!raw) return undefined;
  return z.enum(['sandbox', 'production']).parse(raw);
}
export function allowedStoreEnvironments(): ('sandbox' | 'production')[] {
  const primary = storeEnvironment();
  if (!primary) return [];
  return primary === 'production' && process.env.STORE_BILLING_ALLOW_SANDBOX === 'true'
    ? ['production', 'sandbox']
    : [primary];
}
export function storeReady(provider: 'apple' | 'google') {
  return (
    /^[a-f0-9]{64}$/i.test(process.env.STORE_BILLING_ENCRYPTION_KEY ?? '') &&
    !!storeEnvironment() &&
    Object.keys(storeProducts(provider)).length > 0 &&
    (provider === 'apple'
      ? [
          'APPLE_STORE_ISSUER_ID',
          'APPLE_STORE_KEY_ID',
          'APPLE_STORE_PRIVATE_KEY',
          'APPLE_STORE_BUNDLE_ID',
          ...(storeEnvironment() === 'production' ? ['APPLE_STORE_APP_ID'] : []),
        ]
      : ['GOOGLE_PLAY_SERVICE_ACCOUNT_JSON', 'GOOGLE_PLAY_PACKAGE_NAME']
    ).every((key) => !!process.env[key]?.trim())
  );
}
