import type { MetadataRoute } from 'next';
import { siteOrigin } from '@/lib/site';
import { connection } from 'next/server';

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const privatePaths = ['admin', 'dashboard', 'saved', 'applications', 'profile', 'billing', 'reviews', 'sign-in', 'verify-email', 'telegram', 'forgot-password', 'reset-password'];
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', ...['en', 'am'].flatMap(locale => privatePaths.map(path => `/${locale}/${path}`))] }, sitemap: `${siteOrigin}/sitemap.xml` };
}
