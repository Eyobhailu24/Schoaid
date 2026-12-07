import type { Metadata } from 'next';
import type { Locale } from '@/i18n/messages';
import { siteOrigin } from './site';

export function publicMetadata(locale: Locale, path: string, title: string, description: string, index = true): Metadata {
  const url = `${siteOrigin}/${locale}${path}`;
  const image = `${siteOrigin}/api/share?title=${encodeURIComponent(locale === 'en' ? title : 'Your next chapter starts here.')}`;
  return {
    title, description: description.slice(0, 170),
    alternates: { canonical: url, languages: { en: `${siteOrigin}/en${path}`, am: `${siteOrigin}/am${path}`, 'x-default': `${siteOrigin}/en${path}` } },
    robots: { index, follow: true },
    openGraph: { type: 'website', siteName: 'Schoaid', locale: locale === 'en' ? 'en_US' : 'am_ET', alternateLocale: locale === 'en' ? 'am_ET' : 'en_US', url, title, description, images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export const privateMetadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };
