import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { paginate, type PageQuery } from '../../routes/pagination.ts';

export async function startApplication(userId: string, cycleId: string, locale = 'en') {
  return db.transaction(async (tx) => {
    const application = await tx.execute<{ id: string }>(sql`
      INSERT INTO app.applications (user_id, cycle_id,guide_revision_id,requirements_snapshot)
      SELECT ${userId}, c.id,
        (SELECT r.id FROM app.guides g JOIN app.guide_revisions r ON r.guide_id=g.id WHERE g.cycle_id=c.id
          AND g.access_level='free' AND r.state='published' AND r.locale IN (${locale},'en') ORDER BY (r.locale=${locale}) DESC LIMIT 1),
        jsonb_build_object('revision',c.revision,'officialUrl',c.official_url,'degrees',c.degree_levels,
          'rules',COALESCE((SELECT jsonb_agg(jsonb_build_object('type',rule_type,'definition',definition)) FROM app.eligibility_rules WHERE cycle_id=c.id),'[]'::jsonb))
      FROM app.scholarship_cycles c WHERE c.id = ${cycleId} AND c.state = 'published'
      ON CONFLICT (user_id, cycle_id) DO UPDATE SET user_id = EXCLUDED.user_id RETURNING id
    `);
    const id = application.rows[0]?.id;
    if (!id) throw new HTTPException(404, { message: 'Scholarship not found.' });
    await tx.execute(sql`INSERT INTO app.application_tasks(application_id,step_key,title,task_type)
      SELECT a.id,s.step_key,s.title,'action' FROM app.applications a JOIN app.guide_steps s ON s.revision_id=a.guide_revision_id
      WHERE a.id=${id} ON CONFLICT(application_id,step_key) DO NOTHING`);
    await tx.execute(sql`
      INSERT INTO app.application_tasks (application_id, step_key, title, task_type)
      SELECT * FROM (VALUES (${id}::uuid, '01-eligibility', 'Check the official requirements', 'action'),
        (${id}, '02-deadline', 'Confirm the application deadline', 'action'),
        (${id}, '03-documents', 'Prepare the required documents', 'document'),
        (${id}::uuid, '04-apply', 'Submit on the official website', 'action')) AS defaults(application_id,step_key,title,task_type)
      WHERE NOT EXISTS(SELECT 1 FROM app.applications WHERE id=${id} AND guide_revision_id IS NOT NULL)
      ON CONFLICT (application_id, step_key) DO NOTHING
    `);
    return id;
  });
}

export async function listApplications(userId: string, locale: string, query: PageQuery, applicationId?: string) {
  return paginate(sql`
    SELECT (SELECT revision_id FROM app.application_roadmaps WHERE application_id=a.id) AS "roadmapRevisionId",a.id, a.cycle_id AS "cycleId", a.status,a.notes,a.updated_at AS "updatedAt",a.requirements_snapshot AS snapshot,a.guide_revision_id AS "guideRevisionId", t.title, c.official_url AS "officialUrl",
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', task.id, 'key', task.step_key, 'title', task.title,
          'complete', task.completed_at IS NOT NULL) ORDER BY task.step_key, task.id)
        FROM app.application_tasks task WHERE task.application_id = a.id
      ), '[]'::jsonb) AS tasks
    FROM app.applications a JOIN app.scholarship_cycles c ON c.id = a.cycle_id
    JOIN LATERAL (
      SELECT title FROM app.cycle_translations WHERE cycle_id = c.id AND locale IN (${locale}, 'en')
      ORDER BY (locale = ${locale}) DESC LIMIT 1
    ) t ON true
    WHERE a.user_id = ${userId} AND (${applicationId ?? null}::uuid IS NULL OR a.id=${applicationId ?? null}::uuid)
  `, query, sql`"updatedAt" DESC, id`);
}

export async function scholarshipActivity(userId: string, cycleId: string) {
  const [activity] = (await db.execute<{ saved: boolean; applicationId: string | null }>(sql`
    SELECT EXISTS(SELECT 1 FROM app.saved_scholarships WHERE user_id=${userId} AND cycle_id=${cycleId}) AS saved,
      (SELECT id FROM app.applications WHERE user_id=${userId} AND cycle_id=${cycleId}) AS "applicationId"
  `)).rows;
  return activity;
}

export async function setTask(userId: string, applicationId: string, taskId: string, complete: boolean) {
  await db.transaction(async (tx) => {
    const owner = await tx.execute(sql`
      SELECT id FROM app.applications WHERE id = ${applicationId} AND user_id = ${userId} FOR UPDATE
    `);
    if (!owner.rows.length) throw new HTTPException(404, { message: 'Checklist not found.' });
    const updated = await tx.execute(sql`
      UPDATE app.application_tasks SET completed_at = CASE WHEN ${complete} THEN COALESCE(completed_at, now()) ELSE NULL END
      WHERE id = ${taskId} AND application_id = ${applicationId} RETURNING id
    `);
    if (!updated.rows.length) throw new HTTPException(404, { message: 'Task not found.' });
    await tx.execute(sql`
      UPDATE app.applications SET updated_at = now(),
        status = CASE WHEN status = 'planning' AND ${complete} THEN 'in_progress' ELSE status END
      WHERE id = ${applicationId}
    `);
  });
}

export async function setSaved(userId: string, cycleId: string, saved: boolean) {
  if (!saved) {
    await db.execute(sql`DELETE FROM app.saved_scholarships WHERE user_id = ${userId} AND cycle_id = ${cycleId}`);
    return;
  }
  const result = await db.execute(sql`
    INSERT INTO app.saved_scholarships (user_id, cycle_id)
    SELECT ${userId}, id FROM app.scholarship_cycles WHERE id = ${cycleId} AND state = 'published'
    ON CONFLICT (user_id, cycle_id) DO UPDATE SET user_id = EXCLUDED.user_id RETURNING cycle_id
  `);
  if (!result.rows.length) throw new HTTPException(404, { message: 'Scholarship not found.' });
}

export async function updateApplication(user:string,id:string,notes:string,status:string){
 const result=await db.execute(sql`UPDATE app.applications SET notes=${notes},status=${status},updated_at=now()
  WHERE id=${id} AND user_id=${user} RETURNING id`);
 if(!result.rows.length)throw new HTTPException(404,{message:'Application not found.'});
}
