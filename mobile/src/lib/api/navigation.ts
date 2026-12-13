import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { SITE_URL } from './auth';
export async function openHelpfulLink(value: string) {
  const url = new URL(value, SITE_URL);
  if (url.protocol !== 'https:' && url.origin !== new URL(SITE_URL).origin)
    throw new Error('Unsupported link.');
  if (url.origin !== new URL(SITE_URL).origin) {
    await WebBrowser.openBrowserAsync(url.href);
    return;
  }
  const path = url.pathname.replace(/^\/(en|am)(?=\/|$)/, '') || '/';
  const direct: Record<string, string> = {
    '/': '/',
    '/dashboard': '/(tabs)/account',
    '/profile': '/profile',
    '/saved': '/(tabs)/saved',
    '/applications': '/(tabs)/applications',
    '/guides': '/(tabs)/guides',
    '/help': '/support',
    '/support': '/support',
    '/sign-in': '/sign-in',
    '/forgot-password': '/reset-password',
    '/pricing': '/billing',
    '/billing': '/billing',
  };
  if (direct[path]) {
    router.push(direct[path]);
    return;
  }
  const profile = path.match(
    /^\/(?:admin\/)?profile\/(account|security|study|preferences|sessions)$/,
  );
  if (profile) {
    router.push('/account/' + profile[1]);
    return;
  }
  const scholarship = path.match(/^\/scholarships\/([a-f0-9-]+)(?:\/roadmap)?$/i);
  if (scholarship) {
    router.push('/opportunity/' + scholarship[1]);
    return;
  }
  const journey = path.match(/^\/applications\/([a-f0-9-]+)\/roadmap$/i);
  if (journey) {
    router.push({
      pathname: '/applications/[id]/roadmap',
      params: {
        id: journey[1],
        ...(url.searchParams.has('step') ? { step: url.searchParams.get('step')! } : {}),
      },
    });
    return;
  }
  const guide = path.match(/^\/guides\/([a-z0-9-]+)$/i);
  if (guide) {
    router.push('/guide/' + guide[1]);
    return;
  }
  await WebBrowser.openBrowserAsync(url.href);
}
