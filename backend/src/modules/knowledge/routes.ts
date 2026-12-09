import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { registerRoute } from '../../routes/register.ts';
import { answerHelp } from '../help/service.ts';
import { articleDetails,knowledgeList } from './repository.ts';
import { knowledgeOverview,reindexArticle } from './service.ts';
import { knowledgeSettings,saveKnowledgeSettings } from './settings.ts';
import { knowledgeSettingsInput,playgroundInput } from './schemas.ts';
import { guidanceAction,guidanceEdit,guidanceInput,guidanceList,guidanceVersion,readGuidance,saveGuidance } from './guidance-service.ts';
import { destination } from './destinations.ts';
export const knowledgeRoutes=new Hono(); const route=registerRoute(knowledgeRoutes);
route({method:'get',path:'/admin/knowledge/platform/list',summary:'Search platform guidance',authenticated:true,query:listQuery},async c=>{
 await requireUser(c,'staff.enter','knowledge.read');return c.json(await guidanceList(valid(listQuery,c.req.query())));
});
route({method:'get',path:'/admin/knowledge/platform/destinations',summary:'List approved assistant navigation destinations',authenticated:true},async c=>{
 await requireUser(c,'staff.enter','knowledge.read');return c.json(destination.options);
});
route({method:'post',path:'/admin/knowledge/platform',summary:'Create draft platform guidance',authenticated:true,input:guidanceInput},async c=>{
 const actor=await requireUser(c,'staff.enter','knowledge.read','knowledge.manage');return c.json(await saveGuidance(await body(c,guidanceInput),actor.id));
});
route({method:'get',path:'/admin/knowledge/platform/:id',summary:'Read platform guidance for editing',authenticated:true},async c=>{
 await requireUser(c,'staff.enter','knowledge.read');return c.json(await readGuidance(valid(z.uuid(),c.req.param('id'))));
});
route({method:'put',path:'/admin/knowledge/platform/:id',summary:'Save a platform guidance draft',authenticated:true,input:guidanceEdit},async c=>{
 const actor=await requireUser(c,'staff.enter','knowledge.read','knowledge.manage'),input=await body(c,guidanceEdit);
 return c.json(await saveGuidance(input,actor.id,valid(z.uuid(),c.req.param('id')),input.version));
});
for(const action of ['publish','archive','delete'] as const)route({method:'post',path:`/admin/knowledge/platform/:id/${action}`,summary:`${action} platform guidance`,authenticated:true,input:guidanceVersion},async c=>{
 const actor=await requireUser(c,'staff.enter','knowledge.read','knowledge.manage'),input=await body(c,guidanceVersion);
 await guidanceAction(valid(z.uuid(),c.req.param('id')),action,input.version,actor.id);return c.json({saved:true});
});
route({method:'get',path:'/admin/knowledge',summary:'Inspect published knowledge and indexing readiness',authenticated:true},async c=>{
 await requireUser(c,'staff.enter','knowledge.read');return c.json(await knowledgeOverview());
});
route({method:'get',path:'/admin/knowledge/articles/list',summary:'Search published knowledge revisions',authenticated:true,query:listQuery},async c=>{
 await requireUser(c,'staff.enter','knowledge.read');return c.json(await knowledgeList(valid(listQuery,c.req.query())));
});
route({method:'get',path:'/admin/knowledge/articles/:id',summary:'Inspect indexed article passages',authenticated:true},async c=>{
 await requireUser(c,'staff.enter','knowledge.read');const item=await articleDetails(valid(z.uuid(),c.req.param('id')));if(!item)throw new HTTPException(404);return c.json(item);
});
route({method:'post',path:'/admin/knowledge/articles/:id/reindex',summary:'Queue published article indexing',authenticated:true},async c=>{
 const actor=await requireUser(c,'staff.enter','knowledge.read','knowledge.manage');return c.json(await reindexArticle(valid(z.uuid(),c.req.param('id')),actor.id));
});
route({method:'get',path:'/admin/knowledge/settings',summary:'Read assistant settings without credentials',authenticated:true},async c=>{
 await requireUser(c,'staff.enter','knowledge.read');return c.json(await knowledgeSettings());
});
route({method:'put',path:'/admin/knowledge/settings',summary:'Configure assistant generation and daily budget',authenticated:true,input:knowledgeSettingsInput},async c=>{
 const actor=await requireUser(c,'staff.enter','knowledge.read','knowledge.manage');await saveKnowledgeSettings(await body(c,knowledgeSettingsInput),actor.id);return c.json({saved:true});
});
route({method:'post',path:'/admin/knowledge/playground',summary:'Test bilingual retrieval with optional generation',authenticated:true,input:playgroundInput},async c=>{
 const actor=await requireUser(c,'staff.enter','knowledge.read');const input=await body(c,playgroundInput);
 if(input.generate)await requireUser(c,'knowledge.manage');
 return c.json(await answerHelp(input.question,input.locale,'admin:'+actor.id,{generate:input.generate,diagnostics:true,context:{page:input.page}}));
});
