import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Locale } from '@/i18n/messages';
import type { Account } from './types';
import { ApiError } from './client';

const origin = (process.env.BACKEND_URL || 'http://localhost:4000').replace(/\/+$/, '');

export async function serverApi<T>(path: string, privateRequest = false): Promise<T> {
  const cookie = privateRequest ? (await headers()).get('cookie') : null;
  let response: Response;
  try {
    response = await fetch(`${origin}/api/v1${path}`, {
      cache: privateRequest?'no-store':'force-cache',...(!privateRequest?{next:{revalidate:60,tags:['catalog']}}:{}), headers: cookie ? { cookie } : undefined, signal: AbortSignal.timeout(6000),
    });
  } catch {
    throw new ApiError(503, 'The catalog is temporarily unavailable.');
  }
  if (!response.ok) throw new ApiError(response.status, 'The request could not be completed.');
  return response.json();
}

const getAccount = cache(() => serverApi<Account>('/me', true));

export async function requireAccount(locale: Locale, next: string) {
  try {
    return await getAccount();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect(`/${locale}/sign-in?next=${encodeURIComponent(next)}`);
    throw error;
  }
}
