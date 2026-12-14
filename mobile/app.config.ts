import type { ConfigContext, ExpoConfig } from 'expo/config';
export default function configure({ config }: ConfigContext): ExpoConfig {
  if (process.env.APP_DISTRIBUTION && !['direct', 'store'].includes(process.env.APP_DISTRIBUTION))
    throw new Error('APP_DISTRIBUTION must be store or direct.');
  const distribution = process.env.APP_DISTRIBUTION === 'direct' ? 'direct' : 'store';
  if (distribution === 'direct' && process.env.EAS_BUILD_PLATFORM === 'ios')
    throw new Error('The direct distribution is an Android APK. Use store for iOS.');
  if (['store', 'direct', 'production', 'preview'].includes(process.env.EAS_BUILD_PROFILE ?? '')) {
    for (const name of ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_SITE_URL']) {
      const url = new URL(process.env[name] ?? 'http://localhost');
      if (url.protocol !== 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname))
        throw new Error(name + ' must be the deployed HTTPS URL for release builds.');
    }
  }
  return {
    ...config,
    name: 'Schoaid',
    slug: 'e-scholar',
    runtimeVersion: { policy: 'fingerprint' },
    updates: {
      ...config.updates,
      url: 'https://u.expo.dev/' + config.extra?.eas?.projectId,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
    },
    extra: { ...config.extra, distribution },
    plugins: (config.plugins ?? []).filter(
      (plugin) =>
        distribution === 'store' || (Array.isArray(plugin) ? plugin[0] : plugin) !== 'expo-iap',
    ),
  };
}
