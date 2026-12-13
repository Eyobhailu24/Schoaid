import { Hono } from 'hono';
import { z } from 'zod';
import { registerRoute } from '../../routes/register.ts';
import { body, valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { requireUser } from '../../middleware/session.ts';
import { auth } from '../auth/service.ts';
import { youtubeInput, youtubeUrl } from '../../integrations/youtube.ts';
import { mediaInput } from '../roadmaps/schemas.ts';
import { mediaOutput, playbackOutput } from '../roadmaps/responses.ts';
import {
  addYoutube,
  beginMedia,
  finalizeMedia,
  readMedia,
  updateMedia,
  deleteMedia,
  mediaPlayback,
  guidePlayback,
  listMedia,
} from './service.ts';
export const teachingMediaRoutes = new Hono();
const route = registerRoute(teachingMediaRoutes),
  slug = z
    .string()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  locale = z.enum(['en', 'am']);
const scope = (c: { req: { param: (key: string) => string | undefined } }) => ({
  slug: valid(slug, c.req.param('slug')),
  locale: valid(locale, c.req.param('locale')),
});
const asset = (c: { req: { param: (key: string) => string | undefined } }) =>
  valid(z.uuid(), c.req.param('mediaId'));
const root = '/admin/content/guide/:slug/:locale/media';
route(
  {
    method: 'get',
    path: '/admin/roadmaps/:id/media/:mediaId/playback',
    summary: 'Preview scoped roadmap media',
    authenticated: true,
    response: playbackOutput,
  },
  async (c) => {
    const user = await requireUser(c, 'staff.enter', 'roadmaps.read');
    c.header('Cache-Control', 'private, no-store');
    return c.json(
      await mediaPlayback(
        asset(c),
        user.id,
        undefined,
        true,
        undefined,
        valid(z.uuid(), c.req.param('id')),
      ),
    );
  },
);
route(
  {
    method: 'post',
    path: '/admin/roadmaps/:id/media/youtube',
    summary: 'Add a YouTube teaching video',
    authenticated: true,
    input: youtubeInput,
  },
  async (c) => {
    const user = await requireUser(c, 'staff.enter', 'roadmaps.read', 'roadmaps.media.manage');
    return c.json(
      await addYoutube(valid(z.uuid(), c.req.param('id')), user.id, await body(c, youtubeInput)),
    );
  },
);
route(
  {
    method: 'get',
    path: root + '/list',
    summary: 'Search guide teaching media',
    authenticated: true,
    query: listQuery,
  },
  async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.read_drafts');
    return c.json(await listMedia(scope(c), valid(listQuery, c.req.query())));
  },
);
route(
  {
    method: 'post',
    path: root,
    summary: 'Reserve an uploaded guide teaching asset',
    authenticated: true,
    input: mediaInput,
  },
  async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
    return c.json(await beginMedia(scope(c), user.id, await body(c, mediaInput)));
  },
);
route(
  {
    method: 'post',
    path: root + '/youtube',
    summary: 'Add a guide YouTube video',
    authenticated: true,
    input: youtubeInput,
  },
  async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
    return c.json(await addYoutube(scope(c), user.id, await body(c, youtubeInput)));
  },
);
route(
  {
    method: 'get',
    path: root + '/:mediaId',
    summary: 'Read guide teaching media',
    authenticated: true,
    response: mediaOutput,
  },
  async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.read_drafts');
    return c.json(await readMedia(scope(c), asset(c)));
  },
);
const metadata = z.object({
  title: youtubeInput.shape.title,
  transcript: youtubeInput.shape.transcript,
  url: youtubeUrl.optional(),
});
route(
  {
    method: 'put',
    path: root + '/:mediaId',
    summary: 'Edit unpublished guide teaching media',
    authenticated: true,
    input: metadata,
  },
  async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
    return c.json(await updateMedia(scope(c), asset(c), await body(c, metadata), user.id));
  },
);
route(
  {
    method: 'post',
    path: root + '/:mediaId/finalize',
    summary: 'Scan and finalize uploaded guide media',
    authenticated: true,
  },
  async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
    return c.json(await finalizeMedia(scope(c), asset(c)));
  },
);
route(
  {
    method: 'delete',
    path: root + '/:mediaId',
    summary: 'Delete unreferenced guide media',
    authenticated: true,
  },
  async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
    return c.json(await deleteMedia(scope(c), asset(c)));
  },
);
route(
  {
    method: 'get',
    path: root + '/:mediaId/playback',
    summary: 'Preview guide media',
    authenticated: true,
    response: playbackOutput,
  },
  async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.read_drafts');
    c.header('Cache-Control', 'private, no-store');
    return c.json(await mediaPlayback(asset(c), user.id, undefined, true, undefined, scope(c)));
  },
);
route(
  {
    method: 'get',
    path: '/guides/:slug/media/:mediaId',
    summary: 'Play media from an accessible published guide',
    query: z.object({ locale }),
    response: playbackOutput,
  },
  async (c) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (session) await requireUser(c);
    c.header('Cache-Control', 'private, no-store');
    return c.json(
      await guidePlayback(
        { slug: valid(slug, c.req.param('slug')), locale: valid(locale, c.req.query('locale')) },
        asset(c),
        session?.user.id,
      ),
    );
  },
);
