'use client';
import { useQuery } from '@tanstack/react-query';
import type { Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';
import type { Application, Listing } from '@/lib/api/types';

export function workspaceKey(kind: 'saved' | 'applications', id: string | undefined, locale: Locale) {
  return [kind, id, locale] as const;
}

export function useApplications(id: string | undefined, locale: Locale, initialData?: Application[]) {
  return useQuery({
    queryKey: workspaceKey('applications', id, locale),
    queryFn: ({ signal }) => api<Application[]>(`/applications?locale=${locale}`, { signal }),
    enabled: Boolean(id), initialData,
  });
}

export function useSaved(id: string | undefined, locale: Locale) {
  return useQuery({
    queryKey: workspaceKey('saved', id, locale),
    queryFn: ({ signal }) => api<Listing[]>(`/saved?locale=${locale}`, { signal }),
    enabled: Boolean(id),
  });
}
