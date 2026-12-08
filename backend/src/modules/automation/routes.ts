import { Hono } from 'hono';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { discoverySettings,discoverySettingsInput,saveDiscoverySettings } from '../discovery/settings.ts';
import { listQuery } from '../../routes/list.ts';
import { registerRoute } from '../../routes/register.ts';
import { jobsList,runsList,taskRecords,tasksList } from './repository.ts';
import { jobId,taskKind } from './schemas.ts';
import { automationOverview,readJob,readRun,requestDiscovery,retryJob } from './service.ts';
export const automationRoutes=new Hono();
const route=registerRoute(automationRoutes);
route({method:'get',path:'/admin/automation/tasks/list',summary:'Search background task status',authenticated:true,query:listQuery},async c=>{
 await requireUser(c,'staff.enter','automation.read');return c.json(await tasksList(valid(listQuery,c.req.query())));
});
route({method:'get',path:'/admin/automation/schedules',summary:'Read supported discovery schedule',authenticated:true},async c=>{
  await requireUser(c,'staff.enter','automation.read');return c.json(await discoverySettings());
});
route({method:'put',path:'/admin/automation/schedules',summary:'Update supported discovery schedule',authenticated:true,input:discoverySettingsInput},async c=>{
  const actor=await requireUser(c,'staff.enter','automation.read','automation.manage');await saveDiscoverySettings(await body(c,discoverySettingsInput),actor.id);return c.json({saved:true});
});
route({method:'get',path:'/admin/automation',summary:'Inspect worker and queue health',authenticated:true},async c=>{
  await requireUser(c,'staff.enter','automation.read'); return c.json(await automationOverview());
});
for(const kind of ['jobs','runs'] as const) route({method:'get',path:`/admin/automation/${kind}/list`,summary:`Search automation ${kind}`,authenticated:true,query:listQuery},async c=>{
  await requireUser(c,'staff.enter','automation.read'); const query=valid(listQuery,c.req.query()); return c.json(await (kind==='jobs'?jobsList(query):runsList(query)));
});
route({method:'get',path:'/admin/automation/tasks',summary:'List supported background tasks',authenticated:true},async c=>{
  await requireUser(c,'staff.enter','automation.read'); return c.json(await taskRecords());
});
route({method:'get',path:'/admin/automation/tasks/:kind',summary:'Read a task',authenticated:true},async c=>{
  await requireUser(c,'staff.enter','automation.read'); const kind=valid(taskKind,c.req.param('kind')); return c.json((await taskRecords()).find(task=>task.id===kind));
});
route({method:'get',path:'/admin/automation/jobs/:id',summary:'Read safe job details and attempts',authenticated:true},async c=>{
  await requireUser(c,'staff.enter','automation.read'); return c.json(await readJob(valid(jobId,c.req.param('id'))));
});
route({method:'post',path:'/admin/automation/jobs/:id/retry',summary:'Retry an eligible failed job',authenticated:true},async c=>{
  const actor=await requireUser(c,'staff.enter','automation.read','automation.manage'); await retryJob(valid(jobId,c.req.param('id')),actor.id); return c.json({queued:true});
});
route({method:'post',path:'/admin/automation/tasks/discovery_scan/run',summary:'Queue a discovery scan',authenticated:true},async c=>{
  const actor=await requireUser(c,'staff.enter','automation.read','automation.manage','catalog.publish'); return c.json(await requestDiscovery(actor.id));
});

route({method:'get',path:'/admin/automation/runs/:id',summary:'Read an automation execution',authenticated:true},async c=>{
 await requireUser(c,'staff.enter','automation.read');const id=valid(jobId,c.req.param('id'));
 return c.json(await readRun(id));
});
