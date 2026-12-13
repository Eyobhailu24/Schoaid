export function helperContext(
  path: string,
): { page: string } | { application: string; step: string } {
  const step = path.match(/^\/applications\/([^/]+)\/roadmap\/steps\/([^/]+)$/);
  if (step) return { application: step[1], step: step[2] };
  const profile = path.match(/^\/account\/(account|security|study|preferences|sessions)$/);
  if (profile) return { page: profile[1] === 'account' ? 'profile' : profile[1] };
  if (path === '/profile') return { page: 'profile' };
  for (const [prefix, page] of Object.entries({
    '/opportunity': 'discover',
    '/applications': 'applications',
    '/saved': 'saved',
    '/guide': 'guides',
    '/reviews': 'reviews',
    '/billing': 'billing',
    '/support': 'support',
    '/reset-password': 'password-reset',
    '/sign-in': 'sign-in',
  }))
    if (path.startsWith(prefix)) return { page };
  return { page: 'home' };
}
