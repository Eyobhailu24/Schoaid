import type { MetadataRoute } from 'next';
import { siteOrigin, policiesApproved } from '@/lib/site';
import { serverApi } from '@/lib/api/server';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ['', '/guides', '/help', '/pricing', '/support', ...(policiesApproved ? ['/privacy', '/terms', '/refunds'] : [])];
  const guides = await serverApi<{ slug: string }[]>('/guides?locale=en');
  pages.push(...guides.map(guide => `/guides/${encodeURIComponent(guide.slug)}`));
  let after = '';
  // Bounded batches keep large catalogs out of a single API response.
  for (let batch = 0; batch < 40; batch++) {
    const data = await serverApi<{ items: { id: string }[]; after: string | null }>(`/public-index${after ? `?after=${after}` : ''}`);
    pages.push(...data.items.map(item => `/scholarships/${item.id}`));
    if (!data.after) break;
    after = data.after;
  }
  return pages.flatMap(path => ['en', 'am'].map(locale => ({ url: `${siteOrigin}/${locale}${path}`, alternates: { languages: { en: `${siteOrigin}/en${path}`, am: `${siteOrigin}/am${path}` } } })));
}
