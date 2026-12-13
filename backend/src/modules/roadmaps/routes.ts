import { Hono } from 'hono';
import { pageResponse } from '../../routes/pagination.ts';
import {
  savedOutput,
  roadmapOutput,
  journeyOutput,
  previewsOutput,
  playbackOutput,
  mediaOutput,
} from './responses.ts';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body, valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { registerRoute } from '../../routes/register.ts';
import {
  id,
  documentInput,
  editInput,
  versionInput,
  startInput,
  progressInput,
  answersInput,
  updateInput,
  mediaInput,
} from './schemas.ts';
import {
  listRoadmaps,
  coverage,
  getRoadmap,
  revisionHistory,
  revisionDocument,
  linkedCycles,
  draftList,
  mediaList,
  roadmapAvailability,
} from './repository.ts';
import { requestCoverage, createUsTemplate } from './templates.ts';
import { currentAccess } from '../billing/access.ts';
import { getJourney } from './repository.ts';
import { revisionChanges } from './rules.ts';
import {
  saveRoadmap,
  roadmapAction,
  publicRoadmaps,
  startJourney,
  readJourney,
  saveProgress,
  saveAnswers,
  adoptRevision,
} from './service.ts';
import {
  beginMedia,
  readMedia,
  updateMedia,
  finalizeMedia,
  deleteMedia,
  mediaPlayback,
} from './media-service.ts';
import {
  sourceStatus,
  requestRoadmapJob,
  acknowledgeSource,
  roadmapJobStatus,
} from './jobs.ts';
import { youtubeUrl } from '../../integrations/youtube.ts';
export const roadmapRoutes = new Hono();
const route = registerRoute(roadmapRoutes);
const roadmapListQuery = listQuery.extend({ cycle: id.optional() });
const param = (value: string | undefined) => valid(id, value);
const staff = (
  c: Parameters<typeof requireUser>[0],
  ...permissions: string[]
) => requireUser(c, 'staff.enter', 'roadmaps.read', ...permissions);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/list',
    summary: 'Search roadmap drafts and publications',
    authenticated: true,
    query: roadmapListQuery,
    response: pageResponse,
  },
  async (c) => {
    await staff(c);
    return c.json(
      await listRoadmaps(
        valid(listQuery, c.req.query()),
        c.req.query('cycle') ? param(c.req.query('cycle')) : undefined,
      ),
    );
  },
);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/coverage',
    summary: 'Search roadmap coverage for every scholarship',
    authenticated: true,
    query: listQuery,
    response: pageResponse,
  },
  async (c) => {
    await staff(c);
    return c.json(await coverage(valid(listQuery, c.req.query())));
  },
);
route(
  {
    method: 'post',
    path: '/admin/roadmaps/prepare',
    summary:
      'Queue unpublished research scaffolds for missing catalogue journeys',
    authenticated: true,
  },
  async (c) => {
    const user = await staff(c, 'roadmaps.edit');
    return c.json(await requestCoverage(user.id));
  },
);
route(
  {
    method: 'post',
    path: '/admin/roadmaps/template',
    summary: 'Create an unpublished US research reference',
    authenticated: true,
  },
  async (c) => {
    const user = await staff(c, 'roadmaps.edit');
    return c.json(await createUsTemplate(user.id));
  },
);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id/links',
    summary: 'Read linked scholarship names',
    authenticated: true,
  },
  async (c) => {
    await staff(c);
    return c.json(await linkedCycles(param(c.req.param('id'))));
  },
);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id/jobs/:jobId',
    summary: 'Read roadmap background work status',
    authenticated: true,
  },
  async (c) => {
    await staff(c);
    return c.json(
      await roadmapJobStatus(
        param(c.req.param('id')),
        param(c.req.param('jobId')),
      ),
    );
  },
);
for (const kind of ['stages', 'sources'] as const)
  route(
    {
      method: 'get',
      path: `/admin/roadmaps/:id/${kind}/list`,
      summary: 'Search roadmap ' + kind,
      authenticated: true,
      query: listQuery,
      response: pageResponse,
    },
    async (c) => {
      await staff(c);
      return c.json(
        await draftList(
          param(c.req.param('id')),
          kind,
          valid(listQuery, c.req.query()),
        ),
      );
    },
  );
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id/stages/:stage/steps/list',
    summary: 'Search roadmap steps',
    authenticated: true,
    query: listQuery,
    response: pageResponse,
  },
  async (c) => {
    await staff(c);
    return c.json(
      await draftList(
        param(c.req.param('id')),
        'stages',
        valid(listQuery, c.req.query()),
        param(c.req.param('stage')),
      ),
    );
  },
);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id/media/list',
    summary: 'Search teaching media',
    authenticated: true,
    query: listQuery,
    response: pageResponse,
  },
  async (c) => {
    await staff(c);
    return c.json(
      await mediaList(
        param(c.req.param('id')),
        valid(listQuery, c.req.query()),
      ),
    );
  },
);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id/history',
    summary: 'Search published roadmap revisions',
    authenticated: true,
    query: listQuery,
    response: pageResponse,
  },
  async (c) => {
    await staff(c);
    return c.json(
      await revisionHistory(
        param(c.req.param('id')),
        valid(listQuery, c.req.query()),
      ),
    );
  },
);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id/history/:revision',
    summary: 'Preview an immutable roadmap revision',
    authenticated: true,
  },
  async (c) => {
    await staff(c);
    return c.json(
      await revisionDocument(
        param(c.req.param('id')),
        param(c.req.param('revision')),
      ),
    );
  },
);
route(
  {
    method: 'post',
    path: '/admin/roadmaps',
    summary: 'Create a roadmap draft',
    authenticated: true,
    input: documentInput,
    response: savedOutput,
  },
  async (c) => {
    const user = await staff(c, 'roadmaps.edit');
    return c.json(await saveRoadmap(await body(c, documentInput), user.id));
  },
);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id',
    summary: 'Read a roadmap draft',
    authenticated: true,
    response: roadmapOutput,
  },
  async (c) => {
    await staff(c);
    return c.json(await getRoadmap(param(c.req.param('id'))));
  },
);
route(
  {
    method: 'put',
    path: '/admin/roadmaps/:id',
    summary: 'Save a versioned roadmap draft',
    authenticated: true,
    input: editInput,
    response: savedOutput,
  },
  async (c) => {
    const user = await staff(c, 'roadmaps.edit'),
      input = await body(c, editInput);
    return c.json(
      await saveRoadmap(
        input,
        user.id,
        param(c.req.param('id')),
        input.version,
      ),
    );
  },
);
for (const action of [
  'review',
  'publish',
  'archive',
  'delete',
  'duplicate',
] as const)
  route(
    {
      method: 'post',
      path: `/admin/roadmaps/:id/${action}`,
      summary: action + ' a roadmap',
      authenticated: true,
      input: versionInput,
    },
    async (c) => {
      const user = await staff(
        c,
        ...(action === 'review' || action === 'duplicate' || action === 'delete'
          ? ['roadmaps.edit']
          : ['roadmaps.publish']),
      );
      const value = await body(c, versionInput);
      return c.json(
        await roadmapAction(
          param(c.req.param('id')),
          value.version,
          action,
          user.id,
        ),
      );
    },
  );
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id/media/:mediaId',
    summary: 'Read one roadmap teaching asset',
    authenticated: true,
    response: mediaOutput,
  },
  async (c) => {
    await staff(c);
    return c.json(
      await readMedia(param(c.req.param('id')), param(c.req.param('mediaId'))),
    );
  },
);
const mediaMetadata = z.object({
  url: youtubeUrl.optional(),
  title: mediaInput.shape.title,
  transcript: mediaInput.shape.transcript,
});
route(
  {
    method: 'put',
    path: '/admin/roadmaps/:id/media/:mediaId',
    summary: 'Edit metadata of unpublished teaching media',
    authenticated: true,
    input: mediaMetadata,
  },
  async (c) => {
    const user = await staff(c, 'roadmaps.media.manage');
    return c.json(
      await updateMedia(
        param(c.req.param('id')),
        param(c.req.param('mediaId')),
        await body(c, mediaMetadata),
        user.id,
      ),
    );
  },
);
route(
  {
    method: 'post',
    path: '/admin/roadmaps/:id/media',
    summary: 'Reserve a private roadmap media upload',
    authenticated: true,
    input: mediaInput,
  },
  async (c) => {
    const user = await staff(c, 'roadmaps.media.manage');
    return c.json(
      await beginMedia(
        param(c.req.param('id')),
        user.id,
        await body(c, mediaInput),
      ),
    );
  },
);
route(
  {
    method: 'post',
    path: '/admin/roadmaps/:id/media/:mediaId/finalize',
    summary: 'Queue roadmap media validation and scanning',
    authenticated: true,
  },
  async (c) => {
    await staff(c, 'roadmaps.media.manage');
    return c.json(
      await finalizeMedia(
        param(c.req.param('id')),
        param(c.req.param('mediaId')),
      ),
    );
  },
);
route(
  {
    method: 'delete',
    path: '/admin/roadmaps/:id/media/:mediaId',
    summary: 'Remove unreferenced teaching media',
    authenticated: true,
  },
  async (c) => {
    await staff(c, 'roadmaps.media.manage');
    return c.json(
      await deleteMedia(
        param(c.req.param('id')),
        param(c.req.param('mediaId')),
      ),
    );
  },
);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/media/:mediaId/playback',
    summary: 'Preview protected roadmap media',
    authenticated: true,
    response: playbackOutput,
  },
  async (c) => {
    const user = await staff(c);
    c.header('Cache-Control', 'private, no-store');
    return c.json(
      await mediaPlayback(
        param(c.req.param('mediaId')),
        user.id,
        undefined,
        true,
      ),
    );
  },
);
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id/sources',
    summary: 'Read source monitoring results',
    authenticated: true,
  },
  async (c) => {
    await staff(c);
    return c.json(await sourceStatus(param(c.req.param('id'))));
  },
);
route(
  {
    method: 'post',
    path: '/admin/roadmaps/:id/sources/:sourceId/acknowledge',
    summary: 'Acknowledge an official source change after review',
    authenticated: true,
    input: z.object({ digest: z.string().regex(/^[a-f0-9]{64}$/) }),
  },
  async (c) => {
    await staff(c, 'roadmaps.publish');
    return c.json(
      await acknowledgeSource(
        param(c.req.param('id')),
        param(c.req.param('sourceId')),
        (
          await body(
            c,
            z.object({ digest: z.string().regex(/^[a-f0-9]{64}$/) }),
          )
        ).digest,
      ),
    );
  },
);
for (const action of ['check-sources', 'draft'] as const)
  route(
    {
      method: 'post',
      path: `/admin/roadmaps/:id/${action}`,
      summary: 'Queue roadmap ' + action,
      authenticated: true,
    },
    async (c) => {
      const user = await staff(c, 'roadmaps.edit');
      return c.json(
        await requestRoadmapJob(
          param(c.req.param('id')),
          action === 'draft' ? 'roadmap_draft' : 'roadmap_sources',
          user.id,
        ),
      );
    },
  );
route(
  {
    method: 'get',
    path: '/scholarships/:id/roadmaps',
    summary: 'Read published roadmap previews',
    query: z.object({ locale: z.enum(['en', 'am']).default('en') }),
    response: previewsOutput,
  },
  async (c) =>
    c.json(
      await publicRoadmaps(
        param(c.req.param('id')),
        valid(z.enum(['en', 'am']).default('en'), c.req.query('locale')),
      ),
    ),
);
route(
  {
    method: 'get',
    path: '/roadmaps/access',
    summary: 'Check your application roadmap entitlement',
    authenticated: true,
  },
  async (c) => {
    const user = await requireUser(c);
    return c.json({
      active: (await currentAccess(user.id, 'application_roadmaps')).active,
    });
  },
);
route(
  {
    method: 'get',
    path: '/roadmaps/availability',
    summary: 'Check whether reviewed roadmap content is published',
    query: z.object({ locale: z.enum(['en', 'am']).default('en') }),
    response: z.object({ available: z.boolean() }),
  },
  async (c) =>
    c.json(
      await roadmapAvailability(
        valid(z.enum(['en', 'am']).default('en'), c.req.query('locale')),
      ),
    ),
);
route(
  {
    method: 'get',
    path: '/applications/:id/roadmap/update',
    summary: 'Review the latest published roadmap before adopting it',
    authenticated: true,
  },
  async (c) => {
    const user = await requireUser(c, 'applications.manage_own'),
      row = await getJourney(user.id, param(c.req.param('id')));
    if (!(await currentAccess(user.id, 'application_roadmaps')).active)
      return c.json({ error: 'Application Roadmaps access is required.' }, 403);
    if (row.archived)
      return c.json(
        { error: 'This roadmap is archived. Continue your saved revision.' },
        409,
      );
    const next = await revisionDocument(
      row.roadmapId,
      row.latestRevisionId ?? row.revisionId,
    );
    return c.json({
      ...next,
      changes: revisionChanges(row.document, next.document),
    });
  },
);
route(
  {
    method: 'post',
    path: '/applications/:id/roadmap',
    summary: 'Start an entitled personal application roadmap',
    authenticated: true,
    input: startInput,
  },
  async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    return c.json(
      await startJourney(
        user.id,
        param(c.req.param('id')),
        (await body(c, startInput)).roadmapId,
      ),
    );
  },
);
route(
  {
    method: 'get',
    path: '/applications/:id/roadmap',
    summary:
      'Read your pinned roadmap and private progress; load instructions for one selected step',
    authenticated: true,
    query: z.object({ step: id.optional() }),
    response: journeyOutput,
  },
  async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    return c.json(
      await readJourney(
        user.id,
        param(c.req.param('id')),
        c.req.query('step') ? param(c.req.query('step')) : undefined,
      ),
    );
  },
);
route(
  {
    method: 'put',
    path: '/applications/:id/roadmap/answers',
    summary: 'Confirm applicability and reset affected completion',
    authenticated: true,
    input: answersInput,
  },
  async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    return c.json(
      await saveAnswers(
        user.id,
        param(c.req.param('id')),
        await body(c, answersInput),
      ),
    );
  },
);
route(
  {
    method: 'put',
    path: '/applications/:id/roadmap/steps/:stepId',
    summary: 'Update your step progress and private note',
    authenticated: true,
    input: progressInput,
  },
  async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    return c.json(
      await saveProgress(
        user.id,
        param(c.req.param('id')),
        param(c.req.param('stepId')),
        await body(c, progressInput),
      ),
    );
  },
);
route(
  {
    method: 'post',
    path: '/applications/:id/roadmap/update',
    summary: 'Explicitly adopt a reviewed roadmap revision',
    authenticated: true,
    input: updateInput,
  },
  async (c) => {
    const user = await requireUser(c, 'applications.manage_own'),
      input = await body(c, updateInput);
    return c.json(
      await adoptRevision(
        user.id,
        param(c.req.param('id')),
        input.version,
        input.revisionId,
      ),
    );
  },
);
route(
  {
    method: 'get',
    path: '/applications/:id/roadmap/media/:mediaId',
    summary:
      'Issue entitled playback for your pinned or latest reviewed roadmap media',
    authenticated: true,
    query: z.object({ revision: id.optional() }),
    response: playbackOutput,
  },
  async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    return c.json(
      await mediaPlayback(
        param(c.req.param('mediaId')),
        user.id,
        param(c.req.param('id')),
        false,
        c.req.query('revision') ? param(c.req.query('revision')) : undefined,
      ),
    );
  },
);
