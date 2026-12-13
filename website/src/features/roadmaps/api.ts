import { api } from '@/lib/api/client';
import type {
  Roadmap,
  RoadmapDocument,
  Journey,
  Media,
  SourceCheck,
  Answers,
  Progress,
} from './types';
const root = '/admin/roadmaps';
export const readRoadmap = (id: string, signal?: AbortSignal) =>
  api<Roadmap>(root + '/' + id, { signal });
export const saveRoadmap = (id: string | undefined, value: unknown) =>
  api<{ id: string; document: RoadmapDocument; version: number }>(
    root + (id ? '/' + id : ''),
    { method: id ? 'PUT' : 'POST', body: JSON.stringify(value) },
  );
export const roadmapAction = (id: string, action: string, version: number) =>
  api<{ id: string }>(`${root}/${id}/${action}`, {
    method: 'POST',
    body: JSON.stringify({ version }),
  });
export const roadmapJob = (id: string, action: 'draft' | 'check-sources') =>
  api<{ id: string }>(`${root}/${id}/${action}`, { method: 'POST' });
export const roadmapJobStatus = (
  id: string,
  job: string,
  signal?: AbortSignal,
) =>
  api<{ id: string; status: string; error: string | null }>(
    `${root}/${id}/jobs/${job}`,
    { signal },
  );
export const prepareRoadmaps = () => api(root + '/prepare', { method: 'POST' });
export const templateRoadmap = () =>
  api<{ id: string }>(root + '/template', { method: 'POST' });
export const readLinks = (id: string, signal?: AbortSignal) =>
  api<{ id: string; label: string }[]>(`${root}/${id}/links`, { signal });
export const readMedia = (id: string, media: string, signal?: AbortSignal) =>
  api<Media>(`${root}/${id}/media/${media}`, { signal });
export const readSources = (id: string, signal?: AbortSignal) =>
  api<SourceCheck[]>(`${root}/${id}/sources`, { signal });
export const acknowledgeSource = (id: string, source: string, digest: string) =>
  api(`${root}/${id}/sources/${source}/acknowledge`, {
    method: 'POST',
    body: JSON.stringify({ digest }),
  });
export const deleteMedia = (id: string, media: string) =>
  api(`${root}/${id}/media/${media}`, { method: 'DELETE' });
export const updateMedia = (
  id: string,
  media: string,
  title: string,
  transcript: string,
) =>
  api(`${root}/${id}/media/${media}`, {
    method: 'PUT',
    body: JSON.stringify({ title, transcript }),
  });
export const roadmapAccess = (signal?: AbortSignal) =>
  api<{ active: boolean }>('/roadmaps/access', { signal });
export const retryMedia = (id: string, media: string) =>
  api(`${root}/${id}/media/${media}/finalize`, { method: 'POST' });
export async function uploadMedia(
  id: string,
  file: File,
  title: string,
  transcript: string,
) {
  const upload = await api<{
    id: string;
    url: string;
    headers: Record<string, string>;
  }>(`${root}/${id}/media`, {
    method: 'POST',
    body: JSON.stringify({
      title,
      transcript,
      mime: file.type,
      size: file.size,
    }),
  });
  const response = await fetch(upload.url, {
    method: 'PUT',
    headers: upload.headers,
    body: file,
  });
  if (!response.ok) throw new Error('Upload failed. Please try again.');
  await retryMedia(id, upload.id);
  return upload;
}
export const getPlayback = (
  id: string,
  application?: string,
  signal?: AbortSignal,
  revision?: string,
  path?:string,
) =>
  api<{ url: string; mime: string; transcript: string; expiresIn: number;sourceKind:'upload'|'youtube';youtubeId:string|null }>(
    path ?? (application
      ? `/applications/${application}/roadmap/media/${id}`
      : `${root}/media/${id}/playback`) +
      (revision ? '?revision=' + encodeURIComponent(revision) : ''),
    { signal },
  );
export const readJourney = (id: string, signal?: AbortSignal, step?: string) =>
  api<Journey>(
    `/applications/${id}/roadmap` +
      (step ? '?step=' + encodeURIComponent(step) : ''),
    { signal },
  );
export async function startJourney(
  cycle: string,
  roadmap: string,
  locale: string,
) {
  const application = await api<{ id: string }>('/applications', {
    method: 'POST',
    body: JSON.stringify({ cycleId: cycle, locale }),
  });
  await api(`/applications/${application.id}/roadmap`, {
    method: 'POST',
    body: JSON.stringify({ roadmapId: roadmap }),
  });
  return application;
}
export const writeProgress = (
  id: string,
  step: string,
  value: { version: number; status: Progress['status']; note: string },
) =>
  api(`/applications/${id}/roadmap/steps/${step}`, {
    method: 'PUT',
    body: JSON.stringify(value),
  });
export const writeAnswers = (
  id: string,
  value: { version: number; answers: Answers },
) =>
  api(`/applications/${id}/roadmap/answers`, {
    method: 'PUT',
    body: JSON.stringify(value),
  });
export const adoptRevision = (
  id: string,
  version: number,
  revisionId: string,
) =>
  api(`/applications/${id}/roadmap/update`, {
    method: 'POST',
    body: JSON.stringify({ version, revisionId }),
  });
