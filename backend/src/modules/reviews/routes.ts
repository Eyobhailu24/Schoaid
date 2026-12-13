import { Hono } from 'hono';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { pageQuery, pageResponse } from '../../routes/pagination.ts';
import { registerRoute } from '../../routes/register.ts';
import { privateDownload } from '../uploads/service.ts';
import { deleteReview,listReviewers,listReviews,manageReview,readReview } from './admin-service.ts';
import { id,responseInput,reviewInput,staff } from './schemas.ts';
import { ownReview,reviewFile,reviews,submitReview,writeReview } from './service.ts';
export const reviewsRoutes = new Hono();
const route = registerRoute(reviewsRoutes);
route({
    method: 'get', path: '/admin/reviews/list', summary: 'Search review requests', query: listQuery, authenticated: true
}, async (c) => {
    await requireUser(c, staff, 'reviews.queue.read');
    return c.json(await listReviews(valid(listQuery, c.req.query())));
});
route({
    method: 'get', path: '/admin/reviews/reviewers', summary: 'Search active reviewers', query: listQuery, authenticated: true
}, async (c) => {
    await requireUser(c, staff, 'reviews.manage');
    return c.json(await listReviewers(valid(listQuery, c.req.query())));
});
route({
    method: 'get', path: '/admin/reviews/:id', summary: 'Read a review request', authenticated: true
}, async (c) => {
    await requireUser(c, staff, 'reviews.queue.read');
    return c.json(await readReview(valid(id, c.req.param('id'))));
});
const manageReviewInput = z.object({ assignedTo: z.string().max(128).nullable(), status: z.enum(['submitted', 'in_review', 'completed']), feedback: z.string().trim().min(6).max(5000).nullable() });
route({
    method: 'patch', path: '/admin/reviews/:id', summary: 'Reassign a review or manage feedback and status', input: manageReviewInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, staff, 'reviews.manage');
    await manageReview(valid(id, c.req.param('id')), await body(c, manageReviewInput), actor.id);
    return c.json({ saved: true });
});
route({
    method: 'delete', path: '/admin/reviews/:id', summary: 'Delete a review request and expire its files', authenticated: true
}, async (c) => {
    const actor = await requireUser(c, staff, 'reviews.manage');
    await deleteReview(valid(id, c.req.param('id')), actor.id);
    return c.json({ deleted: true });
});
route({
    method: 'get', path: '/review-requests', summary: 'Read your Premium reviews', authenticated: true, query:pageQuery, response:pageResponse
}, async (c) => {
    const user = await requireUser(c);
    return c.json(await reviews(user.id,valid(pageQuery,c.req.query())));
});
route({
    method: 'post', path: '/review-requests', summary: 'Read or submit your Premium reviews', authenticated: true, input: reviewInput
}, async (c) => {
    const user = await requireUser(c);
    const input = await body(c, reviewInput);
    return c.json(await submitReview(user.id, input.kind, input.notes, input.fileId));
});
route({
    method:'get',path:'/review-requests/:id',summary:'Read one review belonging to your account',authenticated:true
},async c=>{const user=await requireUser(c);return c.json(await ownReview(valid(id,c.req.param('id')),user.id));});
route({
    method: 'get', path: '/review-requests/:id/file', summary: 'Download your review file', authenticated: true
}, async (c) => {
    const user = await requireUser(c);
    return c.json({ url: await privateDownload(await reviewFile(valid(id, c.req.param('id')), user.id, false)) });
});
route({
    method: 'get', path: '/admin/reviews', summary: 'List the Premium review queue', authenticated: true, query:pageQuery, response:pageResponse
}, async (c) => {
    await requireUser(c, staff, 'reviews.queue.read');
    return c.json(await reviews(undefined,valid(pageQuery,c.req.query())));
});
route({
    method: 'get', path: '/admin/reviews/:id/file', summary: 'Download a review file as staff', authenticated: true
}, async (c) => {
    const user = await requireUser(c, staff, 'reviews.files.read');
    return c.json({ url: await privateDownload(await reviewFile(valid(id, c.req.param('id')), user.id, true)) });
});
route({
    method: 'post', path: '/admin/reviews/:id/respond', summary: 'Assign a review or submit feedback', authenticated: true, input: responseInput
}, async (c) => {
    const user = await requireUser(c, staff, 'reviews.respond');
    const input = await body(c, responseInput);
    await writeReview(valid(id, c.req.param('id')), user.id, input.feedback);
    return c.json({ saved: true });
});
