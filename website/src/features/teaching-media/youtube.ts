export function youtubeVideoId(value: string): string | null {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
    const parts = u.pathname.split('/').filter(Boolean),
      id =
        u.hostname === 'youtu.be'
          ? parts[0]
          : [
                'youtube.com',
                'www.youtube.com',
                'm.youtube.com',
                'www.youtube-nocookie.com',
              ].includes(u.hostname)
            ? u.pathname === '/watch'
              ? u.searchParams.get('v')
              : ['embed', 'shorts', 'live'].includes(parts[0])
                ? parts[1]
                : null
            : null;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
