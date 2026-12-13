import { z } from 'zod';
export function youtubeId(value: string) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port)
    throw new Error('Use a YouTube HTTPS video link.');
  const host = url.hostname.toLowerCase(),
    parts = url.pathname.split('/').filter(Boolean);
  const id =
    host === 'youtu.be' && parts.length === 1
      ? parts[0]
      : [
            'youtube.com',
            'www.youtube.com',
            'm.youtube.com',
            'youtube-nocookie.com',
            'www.youtube-nocookie.com',
          ].includes(host)
        ? url.pathname === '/watch'
          ? url.searchParams.get('v')
          : ['embed', 'shorts', 'live'].includes(parts[0]) && parts.length === 2
            ? parts[1]
            : null
        : null;
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id))
    throw new Error('Choose a single YouTube video link.');
  return id;
}
export const youtubeUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => {
    try {
      youtubeId(value);
      return true;
    } catch {
      return false;
    }
  }, 'Use a valid HTTPS YouTube video link.');
export const youtubeInput = z.object({
  title: z.string().trim().min(2).max(180),
  url: youtubeUrl,
  transcript: z.string().max(20000).default(''),
});
export const youtubeEmbed = (id: string) => 'https://www.youtube-nocookie.com/embed/' + id;
