'use client';
import { useQuery } from '@tanstack/react-query';
import type { Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';
import type { Application } from '@/lib/api/types';
import type { Page } from '@/lib/api/pagination';

export function workspaceKey(kind: 'saved' | 'applications', id: string | undefined, locale: Locale) {
  return [kind, id, locale] as const;
}

export function scholarshipActivityKey(userId:string|undefined,cycleId:string) { return ['scholarship-activity',userId,cycleId] as const; }
export function useScholarshipActivity(userId:string|undefined,cycleId:string) {
  return useQuery({queryKey:scholarshipActivityKey(userId,cycleId),queryFn:({signal})=>api<{saved:boolean;applicationId:string|null}>(`/scholarships/${cycleId}/activity`,{signal}),enabled:!!userId});
}

export function useApplications(id: string, locale: Locale, initialData: Page<Application>, application?: string) {
  const params = new URLSearchParams({locale,page:String(initialData.page),pageSize:String(initialData.pageSize)});
  if (application) params.set('application',application);
  return useQuery({
    queryKey: [...workspaceKey('applications', id, locale), initialData.page, initialData.pageSize, application],
    queryFn: ({ signal }) => api<Page<Application>>('/applications?'+params, { signal }),
    enabled: Boolean(id), initialData, staleTime:15000,
  });
}
