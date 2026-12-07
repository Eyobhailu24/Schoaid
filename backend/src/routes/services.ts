import { Hono,type Context } from 'hono';
import { endpoints,type Method } from './openapi.ts';
import { getConnInfo } from '@hono/node-server/conninfo';
import { z } from 'zod';
import { getCapabilities } from '../modules/access/service.ts';
import { auth } from '../modules/auth/service.ts';
import { requireUser } from '../middleware/session.ts';
import { body, valid } from './input.ts';
import { locale, listingInput } from '../modules/catalog/schemas.ts';
import { getPublished } from '../modules/catalog/repository.ts';
import { helpArticles, answerHelp, publishHelp } from '../modules/help/service.ts';
import { billingPlans, billingHistory, createOrder, reconcileTelebirr, submitProof, paymentQueue, paymentProofFile, decideProof } from '../modules/billing/service.ts';
import { requireFeature } from '../modules/billing/access.ts';
import { beginUpload, finalizeUpload, privateDownload } from '../modules/uploads/service.ts';
import { reviews, submitReview, reviewFile, writeReview } from '../modules/reviews/service.ts';
import { helpInput,guideInput } from '../modules/content/schemas.ts';
import { listGuides, readGuide, publishGuide } from '../modules/guides/service.ts';
import { matchListing, readProfile, saveProfile } from '../modules/profile/service.ts';
import { decideCandidate, discoveryDashboard, saveDiscoverySource } from '../modules/discovery/service.ts';

const id = z.uuid();
const slug = z.string().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const https = z.url({ protocol: /^https$/ }).max(1000);
const country = z.string().regex(/^[A-Z]{2}$/);
const marketLocale = z.enum(['en','am']);
const staff = 'staff.enter';
const ownBilling = 'billing.manage_own';
const mime = z.enum(['image/png','image/jpeg','application/pdf']);
const statement = z.object({ reference: z.string().trim().min(5).max(80).regex(/^[A-Za-z0-9_-]+$/),
  amount: z.number().int().positive().max(100000000), paidAt: z.iso.datetime({ offset: true }), evidence: z.string().trim().min(4).max(180) });

const serviceBody1=z.object({ question: z.string().trim().min(3).max(400),locale });
const serviceBody2=helpInput;
const serviceBody3=guideInput;
const serviceBody4=z.object({
    locale:marketLocale,timeZone:z.string().max(80).refine((value) => {
      try { new Intl.DateTimeFormat('en',{ timeZone:value }); return true; } catch { return false; }
    },'Choose a valid timezone.'),
    residence:country.nullable(), education:z.enum(['secondary','bachelor','master','doctorate']).nullable(),
    citizenships:z.array(country).max(5),targets:z.array(z.enum(['bachelor','master','doctorate'])).max(3),
    fields:z.array(z.string().trim().min(1).max(60)).max(10), reminders:z.boolean(),
    tests:z.array(z.object({ code:z.enum(['IELTS','TOEFL','DUOLINGO','PTE','CAMBRIDGE']),score:z.number().min(0).max(250),
      takenOn:z.iso.date().nullable() })).max(10),
  });
const serviceBody5=z.object({ key:id,channel:z.enum(['direct','manual']),locale:marketLocale,priceCode:z.string().max(40).optional() });
const serviceBody6=z.object({ reference:z.string().trim().min(5).max(100).optional(), fileId:id.optional() })
    .refine(({ reference,fileId }) => Boolean(reference || fileId),'Add the transaction reference or receipt.');
const serviceBody7=z.object({ purpose:z.enum(['payment_proof','premium_review']),mime,size:z.number().int().positive().max(10485760) });
const serviceBody8=z.object({ decision:z.enum(['approve','reject','request_new_proof']),note:z.string().trim().min(3).max(800),
    evidence:statement.optional() }).refine((item) => item.decision !== 'approve' || Boolean(item.evidence),'Enter the matched merchant transaction.');
const serviceBody9=z.object({ kind:z.enum(['document','essay']),notes:z.string().trim().max(1500),fileId:id });
const serviceBody10=z.object({ feedback:z.string().trim().min(6).max(5000).optional() });
const serviceBody11=z.object({ label:z.string().min(2).max(160),url:https,enabled:z.boolean() });
const serviceBody12=z.object({ draft:listingInput.optional() });
const serviceBodies:Record<string,z.ZodType>={"post /help/chat":serviceBody1,"post /admin/help":serviceBody2,"post /admin/guides":serviceBody3,"put /profile":serviceBody4,"post /billing/orders":serviceBody5,"post /billing/orders/:id/proofs":serviceBody6,"post /uploads":serviceBody7,"post /admin/payments/:id/decision":serviceBody8,"post /review-requests":serviceBody9,"post /admin/reviews/:id/respond":serviceBody10,"put /admin/discovery/sources":serviceBody11,"post /admin/discovery/:id/decision":serviceBody12};

export const services = new Hono();
function route(method:Method,path:string,summary:string,authenticated:boolean,handler:(c:Context)=>Promise<Response>):void;
function route(method:Method,path:string,summary:string,authenticated:boolean,query:z.ZodObject,handler:(c:Context)=>Promise<Response>):void;
function route(method:Method,path:string,summary:string,authenticated:boolean,
  queryOrHandler:z.ZodObject|((c:Context)=>Promise<Response>),handler?:(c:Context)=>Promise<Response>) {
  if (typeof queryOrHandler==='function') {
    endpoints.push({method,path,summary,authenticated,input:serviceBodies[method+' '+path]});
    services.on(method.toUpperCase(),path,queryOrHandler);
  } else {
    endpoints.push({method,path,summary,authenticated,query:queryOrHandler,input:serviceBodies[method+' '+path]});
    if (handler) services.on(method.toUpperCase(),path,handler);
  }
}

route('get','/help/articles','List published help articles',false,z.object({locale}), async (c) => c.json(await helpArticles(valid(locale,c.req.query('locale')))));
route('post','/help/chat','Answer a platform help question',false, async (c) => {
  const { question, locale: language } = await body(c,serviceBody1);
  let visitor = 'unknown';
  try { visitor = getConnInfo(c).remote.address || visitor; } catch { /* In-memory test transport */ }
  if (process.env.TRUST_PROXY === 'true') visitor = c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() || visitor;
  c.header('Cache-Control','no-store');
  return c.json(await answerHelp(question,language,visitor));
});
route('post','/admin/help','Publish a help article revision',true, async (c) => {
  const user = await requireUser(c,staff,'catalog.publish');
  await publishHelp(await body(c,serviceBody2),user.id);
  return c.json({ published: true });
});

route('get','/guides','List guides',false,z.object({locale}), async (c) => c.json(await listGuides(valid(locale,c.req.query('locale')))));
route('get','/guides/:slug','Read a guide with access checks',false,z.object({locale}), async (c) => {
  c.header('Cache-Control','private, no-store');
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  return c.json(await readGuide(valid(slug,c.req.param('slug')),valid(locale,c.req.query('locale')),session?.user.id));
});
route('post','/admin/guides','Publish a guide revision',true, async (c) => {
  const user = await requireUser(c,staff,'catalog.publish');
  const input = await body(c,serviceBody3);
  return c.json({ revision: await publishGuide(input,user.id) });
});

route('get','/profile','Read or update your study profile',true, async (c) => {
  const user = await requireUser(c,'profile.manage_own');
  return c.json(await readProfile(user.id));
});
route('put','/profile','Read or update your study profile',true, async (c) => {
  const user = await requireUser(c,'profile.manage_own');
  const data = await body(c,serviceBody4);
  await saveProfile(user.id,data);
  return c.json({ saved:true });
});
route('get','/scholarships/:id/match','Compare sourced requirements with your profile',true,z.object({locale}), async (c) => {
  const user = await requireUser(c,'profile.manage_own');
  const item = await getPublished(valid(id,c.req.param('id')),valid(locale,c.req.query('locale')));
  if (!item) return c.json({ error:'Scholarship not found.' },404);
  return c.json(await matchListing(user.id,item));
});

route('get','/billing/plans','Read available plan prices and payment methods',false, async (c) => c.json(await billingPlans()));
route('get','/billing','Read your payments and access',true, async (c) => {
  const user = await requireUser(c,ownBilling);
  return c.json(await billingHistory(user.id));
});
route('post','/billing/orders','Create a prepaid Telebirr order',true, async (c) => {
  const user = await requireUser(c,ownBilling);
  const input = await body(c,serviceBody5);
  return c.json(await createOrder(user.id,input.key,input.channel,input.locale,input.priceCode));
});
route('post','/billing/orders/:id/proofs','Submit manual Telebirr evidence',true, async (c) => {
  const user = await requireUser(c,ownBilling);
  const input = await body(c,serviceBody6);
  return c.json(await submitProof(user.id,valid(id,c.req.param('id')),input.reference,input.fileId));
});
route('post','/billing/reconcile/:ref','Check your direct Telebirr payment',true, async (c) => {
  const user = await requireUser(c,ownBilling);
  return c.json(await reconcileTelebirr(valid(z.string().regex(/^ES[a-f0-9]{24}$/),c.req.param('ref')),user.id));
});
route('post','/uploads','Reserve a private upload',true, async (c) => {
  const user = await requireUser(c);
  const input = await body(c,serviceBody7);
  if (input.purpose === 'premium_review') await requireFeature(user.id,'document_reviews');
  else await requireUser(c,ownBilling);
  return c.json(await beginUpload(user.id,input.purpose,input.mime,input.size));
});
route('post','/uploads/:id/finalize','Scan and seal a private upload',true, async (c) => {
  const user = await requireUser(c);
  return c.json(await finalizeUpload(valid(id,c.req.param('id')),user.id));
});
route('get','/admin/payments','List payment claims',true, async (c) => {
  const user=await requireUser(c,staff,'payments.queue.read');
  return c.json(await paymentQueue((await getCapabilities(user.id)).paymentEvidence));
});
route('get','/admin/payments/:id/receipt','Download payment evidence',true, async (c) => {
  await requireUser(c,staff,'payments.proof.read');
  return c.json({ url:await privateDownload(await paymentProofFile(valid(id,c.req.param('id')))) });
});
route('post','/admin/payments/:id/decision','Record a payment claim decision',true, async (c) => {
  const user = await requireUser(c,staff,'payments.queue.read','payments.proof.read','payments.proof.decide');
  const value = await body(c,serviceBody8);
  await decideProof(valid(id,c.req.param('id')),user.id,value.decision,value.note,value.evidence);
  return c.json({ decided:true });
});

route('get','/review-requests','Read or submit your Premium reviews',true, async (c) => {
  const user = await requireUser(c);
  return c.json(await reviews(user.id));
});
route('post','/review-requests','Read or submit your Premium reviews',true, async (c) => {
  const user = await requireUser(c);
  const input = await body(c,serviceBody9);
  return c.json(await submitReview(user.id,input.kind,input.notes,input.fileId));
});
route('get','/review-requests/:id/file','Download your review file',true, async (c) => {
  const user = await requireUser(c);
  return c.json({ url:await privateDownload(await reviewFile(valid(id,c.req.param('id')),user.id,false)) });
});
route('get','/admin/reviews','List the Premium review queue',true, async (c) => {
  await requireUser(c,staff,'reviews.queue.read');
  return c.json(await reviews());
});
route('get','/admin/reviews/:id/file','Download a review file as staff',true, async (c) => {
  const user = await requireUser(c,staff,'reviews.files.read');
  return c.json({ url:await privateDownload(await reviewFile(valid(id,c.req.param('id')),user.id,true)) });
});
route('post','/admin/reviews/:id/respond','Assign a review or submit feedback',true, async (c) => {
  const user = await requireUser(c,staff,'reviews.respond');
  const input = await body(c,serviceBody10);
  await writeReview(valid(id,c.req.param('id')),user.id,input.feedback);
  return c.json({ saved:true });
});

route('get','/admin/discovery','Read discovery sources, candidates and recent runs',true, async (c) => {
  await requireUser(c,staff,'catalog.read_drafts');
  return c.json(await discoveryDashboard());
});
route('put','/admin/discovery/sources','Enable or update a discovery source',true, async (c) => {
  await requireUser(c,staff,'catalog.publish');
  const input = await body(c,serviceBody11);
  await saveDiscoverySource(input.label,input.url,input.enabled);
  return c.json({ saved:true });
});
route('post','/admin/discovery/:id/decision','Create a draft or dismiss a discovery candidate',true, async (c) => {
  const user = await requireUser(c,staff,'catalog.edit_drafts');
  const input = await body(c,serviceBody12);
  return c.json(await decideCandidate(valid(id,c.req.param('id')),user.id,input.draft));
});
