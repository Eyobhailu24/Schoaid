export function trustedWebOrigins() {
  const configured = [
    process.env.BETTER_AUTH_URL || 'http://localhost:3000',
    ...(process.env.AUTH_TRUSTED_ORIGINS?.split(',') ?? []),
    ...(process.env.RAILWAY_PUBLIC_DOMAIN ? ['https://' + process.env.RAILWAY_PUBLIC_DOMAIN] : []),
  ];
  return [
    ...new Set(
      configured
        .filter((x) => x.trim())
        .map((value) => {
          const url = new URL(value.trim());
          if (
            !['http:', 'https:'].includes(url.protocol) ||
            url.username ||
            url.password ||
            url.pathname !== '/' ||
            url.search ||
            url.hash ||
            value.includes('*')
          )
            throw new Error(
              'AUTH_TRUSTED_ORIGINS must contain exact HTTP(S) origins, separated by commas.',
            );
          if (process.env.NODE_ENV === 'production' && url.protocol !== 'https:')
            throw new Error('Production authentication origins must use HTTPS.');
          return url.origin;
        }),
    ),
  ];
}
