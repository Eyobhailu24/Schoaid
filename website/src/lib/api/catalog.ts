import { cache } from 'react';
import { notFound } from 'next/navigation';
import { ApiError } from './client';
import { serverApi } from './server';
import type { Listing } from './types';
import type { Locale } from '@/i18n/messages';

export const publishedListing = cache(async (id: string, locale: Locale) => {
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id)) notFound();
  return serverApi<Listing>(`/scholarships/${id}?locale=${locale}`).catch((error: unknown) => {
    if (error instanceof ApiError && [400, 404].includes(error.status)) notFound();
    throw error;
  });
});
