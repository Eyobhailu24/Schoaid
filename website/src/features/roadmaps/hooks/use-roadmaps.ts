'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as api from '../api';
import type { Journey } from '../types';
export function useRoadmapWrite(id?: string) {
  const client = useQueryClient(),
    router = useRouter();
  return useMutation({
    mutationFn: (value: unknown) => api.saveRoadmap(id, value),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['roadmaps'] });
      router.refresh();
    },
  });
}
export function useRoadmapAction(id: string) {
  const client = useQueryClient(),
    router = useRouter();
  return useMutation({
    mutationFn: ({ action, version }: { action: string; version: number }) =>
      api.roadmapAction(id, action, version),
    onSuccess: async () => {
      await client.invalidateQueries();
      router.refresh();
    },
  });
}
export function useRoadmapJob(id: string) {
  return useMutation({
    mutationFn: (action: 'draft' | 'check-sources') =>
      api.roadmapJob(id, action),
  });
}
export function useRoadmapJobStatus(id: string, user: string, job?: string) {
  return useQuery({
    queryKey: ['roadmap-job', user, id, job],
    queryFn: ({ signal }) => api.roadmapJobStatus(id, job!, signal),
    enabled: !!job,
    refetchInterval: (query) =>
      query.state.data &&
      ['completed', 'failed'].includes(query.state.data.status)
        ? false
        : 5000,
  });
}
export function useRoadmapAccess(user?: string) {
  return useQuery({
    queryKey: ['roadmap-access', user],
    queryFn: ({ signal }) => api.roadmapAccess(signal),
    enabled: !!user,
    staleTime: 15000,
    retry: false,
  });
}
export function useExistingJourney(user?: string, application?: string) {
  return useQuery({
    queryKey: ['roadmap-existing', user, application],
    queryFn: ({ signal }) => api.readJourney(application!, signal),
    enabled: !!user && !!application,
    retry: false,
  });
}
export function useRoadmapTools(id: string, user: string) {
  const client = useQueryClient(),
    router = useRouter();
  return useMutation({
    mutationFn: (
      action:
        | { kind: 'prepare' }
        | { kind: 'template' }
        | { kind: 'upload'; file: File; title: string; transcript: string }
        | { kind: 'metadata'; media: string; title: string; transcript: string }
        | { kind: 'delete'; media: string }
        | { kind: 'retry'; media: string }
        | { kind: 'acknowledge'; source: string; digest: string },
    ) =>
      action.kind === 'prepare'
        ? api.prepareRoadmaps()
        : action.kind === 'template'
          ? api.templateRoadmap()
          : action.kind === 'upload'
            ? api.uploadMedia(id, action.file, action.title, action.transcript)
            : action.kind === 'metadata'
              ? api.updateMedia(
                  id,
                  action.media,
                  action.title,
                  action.transcript,
                )
              : action.kind === 'delete'
                ? api.deleteMedia(id, action.media)
                : action.kind === 'retry'
                  ? api.retryMedia(id, action.media)
                  : api.acknowledgeSource(id, action.source, action.digest),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['roadmaps', user] });
      await client.invalidateQueries({ queryKey: ['admin-list', user] });
      router.refresh();
    },
  });
}
export function useRoadmapLinks(id: string, user: string) {
  return useQuery({
    queryKey: ['roadmaps', user, id, 'links'],
    queryFn: ({ signal }) => api.readLinks(id, signal),
    enabled: !!id,
  });
}
export function usePlayback(
  id: string,
  user: string,
  application?: string,
  revision?: string,
  path?:string,
) {
  return useQuery({
    queryKey: ['roadmap-playback', user, application ?? 'staff', id, revision,path],
    queryFn: ({ signal }) => api.getPlayback(id, application, signal, revision,path),
    enabled: !!id,
    staleTime: 240000,
    gcTime: 300000,
    retry: false,
  });
}
export function useRoadmapStart(cycle: string, locale: string) {
  const router = useRouter(),
    client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.startJourney(cycle, id, locale),
    onSuccess: async (value) => {
      await client.invalidateQueries({ queryKey: ['applications'] });
      router.push(`/${locale}/applications/${value.id}/roadmap`);
    },
  });
}
export function useRoadmapMedia(id: string, user: string, media?: string) {
  return useQuery({
    queryKey: ['roadmaps', user, id, 'media', media],
    queryFn: ({ signal }) => api.readMedia(id, media!, signal),
    enabled: !!media && media !== 'new',
    refetchInterval: (query) =>
      query.state.data?.status === 'scanning' ? 5000 : false,
  });
}
export function useRoadmapSources(id: string, user: string) {
  return useQuery({
    queryKey: ['roadmaps', user, id, 'sources'],
    queryFn: ({ signal }) => api.readSources(id, signal),
    refetchInterval: 15000,
  });
}
export function useJourney(initial: Journey, user: string, step?: string) {
  return useQuery({
    queryKey: ['roadmap-journey', user, initial.applicationId, step],
    queryFn: ({ signal }) =>
      api.readJourney(initial.applicationId, signal, step),
    initialData: initial,
    staleTime: 10000,
  });
}
export function useJourneyWrite(id: string, user: string) {
  const client = useQueryClient(),
    router = useRouter();
  return useMutation({
    mutationFn: (
      action:
        | { kind: 'answers'; value: Parameters<typeof api.writeAnswers>[1] }
        | {
            kind: 'progress';
            step: string;
            value: Parameters<typeof api.writeProgress>[2];
          }
        | { kind: 'update'; version: number; revisionId: string },
    ) =>
      action.kind === 'answers'
        ? api.writeAnswers(id, action.value)
        : action.kind === 'progress'
          ? api.writeProgress(id, action.step, action.value)
          : api.adoptRevision(id, action.version, action.revisionId),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: ['roadmap-journey', user, id],
      });
      router.refresh();
    },
  });
}
