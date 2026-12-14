import { Hono } from 'hono';
import { z } from 'zod';
import { registerRoute } from '../../routes/register.ts';
import { valid } from '../../routes/input.ts';
import { releaseListing } from './schemas.ts';
import { latestReleases, releaseDownload } from './service.ts';
export const mobileReleaseRoutes = new Hono(),
  route = registerRoute(mobileReleaseRoutes);
route(
  {
    method: 'get',
    path: '/mobile/releases',
    summary: 'Read the latest published mobile downloads',
    response: releaseListing,
  },
  async (c) => {
    c.header('Cache-Control', 'public, max-age=0, s-maxage=60');
    return c.json(await latestReleases());
  },
);
route(
  {
    method: 'get',
    path: '/mobile/releases/:id/download',
    summary: 'Download a published Android APK',
  },
  async (c) => {
    c.header('Cache-Control', 'private, no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    return c.redirect(await releaseDownload(valid(z.uuid(), c.req.param('id'))), 302);
  },
);
