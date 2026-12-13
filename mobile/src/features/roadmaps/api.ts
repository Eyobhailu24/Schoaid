import { api } from '../../lib/api/client';
import type { Answers } from './types';
export const roadmapApi = {
  startApplication: (cycleId: string, locale: string) =>
    api<{ id: string }>('/applications', {
      method: 'POST',
      body: JSON.stringify({ cycleId, locale }),
    }),
  start: (applicationId: string, roadmapId: string) =>
    api('/applications/' + applicationId + '/roadmap', {
      method: 'POST',
      body: JSON.stringify({ roadmapId }),
    }),
  answers: (id: string, version: number, answers: Answers) =>
    api('/applications/' + id + '/roadmap/answers', {
      method: 'PUT',
      body: JSON.stringify({
        version,
        answers: Object.fromEntries(Object.entries(answers).filter(([, value]) => value?.trim())),
      }),
    }),
  progress: (id: string, stepId: string, version: number, status: string, note: string) =>
    api('/applications/' + id + '/roadmap/steps/' + stepId, {
      method: 'PUT',
      body: JSON.stringify({ version, status, note }),
    }),
  adopt: (id: string, version: number, revisionId: string) =>
    api('/applications/' + id + '/roadmap/update', {
      method: 'POST',
      body: JSON.stringify({ version, revisionId }),
    }),
};
