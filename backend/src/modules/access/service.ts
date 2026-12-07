import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';

export async function getCapabilities(userId: string) {
  return (await db.execute<{ staff: boolean; catalog: boolean; edit: boolean; publish: boolean; roles: boolean; payments: boolean; reviews: boolean; paymentEvidence: boolean; paymentDecision:boolean; reviewFiles:boolean; reviewRespond:boolean; support:boolean; plans:boolean; refunds:boolean }>(sql`
    SELECT app.has_permission(${userId}, 'staff.enter') AS staff,
      app.has_permission(${userId}, 'catalog.read_drafts') AS catalog,
      app.has_permission(${userId}, 'catalog.edit_drafts') AS edit,
      app.has_permission(${userId}, 'catalog.publish') AS publish,
      app.has_permission(${userId}, 'roles.manage') AS roles,
      app.has_permission(${userId}, 'payments.queue.read') AS payments,
      app.has_permission(${userId}, 'payments.proof.read') AS "paymentEvidence",
      app.has_permission(${userId}, 'payments.proof.decide') AS "paymentDecision",
      app.has_permission(${userId}, 'reviews.files.read') AS "reviewFiles",
      app.has_permission(${userId}, 'reviews.respond') AS "reviewRespond",
      app.has_permission(${userId}, 'users.support_read') AS support,
      app.has_permission(${userId},'billing.manage_plans') AS plans,
      app.has_permission(${userId},'payments.refund') AS refunds,
      app.has_permission(${userId}, 'reviews.queue.read') AS reviews
  `)).rows[0];
}

export async function accessCatalog() {
  const [roles, permissions, templates] = await Promise.all([
    db.execute(sql`
      SELECT r.code, r.name, r.description,
        ARRAY(SELECT permission_code FROM app.role_permissions WHERE role_code = r.code ORDER BY permission_code) AS permissions
      FROM app.roles r ORDER BY r.code
    `),
    db.execute(sql`SELECT code, area, label, description FROM app.permissions WHERE delegable ORDER BY area, label`),
    db.execute(sql`
      SELECT t.code, t.name, t.description,
        ARRAY(SELECT permission_code FROM app.template_permissions WHERE template_code = t.code ORDER BY permission_code) AS permissions
      FROM app.permission_templates t ORDER BY t.name
    `),
  ]);
  return { roles: roles.rows, permissions: permissions.rows, templates: templates.rows };
}

export async function saveRole(code: string, name: string, permissions: string[], actor: string) {
  if (['admin', 'customer'].includes(code)) throw new HTTPException(400, { message: 'Built-in roles are fixed.' });
  await db.transaction(async (tx) => {
    await tx.execute(sql`
      INSERT INTO app.roles (code, name) VALUES (${code}, ${name})
      ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
    `);
    const before = await tx.execute<{ permission_code: string }>(sql`
      SELECT permission_code FROM app.role_permissions WHERE role_code = ${code} ORDER BY permission_code
    `);
    const requested = [...new Set(permissions)].sort();
    if (requested.length) {
      const list = sql.join(requested.map((permission) => sql`${permission}`), sql`, `);
      const valid = await tx.execute(sql`SELECT code FROM app.permissions WHERE delegable AND code IN (${list})`);
      if (valid.rows.length !== requested.length) throw new HTTPException(400, { message: 'Choose permissions from the list.' });
      await tx.execute(sql`DELETE FROM app.role_permissions WHERE role_code = ${code}`);
      await tx.execute(sql`
        INSERT INTO app.role_permissions (role_code, permission_code)
        SELECT ${code}, p.code FROM app.permissions p WHERE p.delegable AND p.code IN (${list})
      `);
    } else {
      await tx.execute(sql`DELETE FROM app.role_permissions WHERE role_code = ${code}`);
    }
    await tx.execute(sql`
      INSERT INTO app.audit_log (actor_user_id, action, target_type, target_id, details)
      VALUES (${actor}, 'role.saved', 'role', ${code},
        ${JSON.stringify({ before: before.rows.map(({ permission_code }) => permission_code), after: requested })}::jsonb)
    `);
  });
}

export async function assignRole(email: string, code: string, assign: boolean, actor: string) {
  if (code==='customer') throw new HTTPException(400, { message: 'Every account already has Customer access.' });
  await db.transaction(async (tx) => {
    const user = (await tx.execute<{ id: string }>(sql`SELECT id FROM public."user" WHERE email = ${email}`)).rows[0];
    if (!user) throw new HTTPException(404, { message: 'No user with that email.' });
    const role = await tx.execute(sql`SELECT code FROM app.roles WHERE code = ${code}`);
    if (!role.rows.length) throw new HTTPException(404, { message: 'Role not found.' });
    if (code==='admin') {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(21993011)`);
      if (!assign && (await tx.execute(sql`SELECT 1 FROM app.user_roles WHERE role_code='admin' AND user_id<>${user.id} LIMIT 1`)).rows.length===0) {
        throw new HTTPException(409,{message:'At least one Admin must remain.'});
      }
    }
    const changed = assign
      ? await tx.execute(sql`
          INSERT INTO app.user_roles (user_id, role_code, assigned_by) VALUES (${user.id}, ${code}, ${actor})
          ON CONFLICT DO NOTHING RETURNING role_code
        `)
      : await tx.execute(sql`DELETE FROM app.user_roles WHERE user_id = ${user.id} AND role_code = ${code} RETURNING role_code`);
    if (!changed.rows.length) return;
    await tx.execute(sql`
      INSERT INTO app.audit_log (actor_user_id, action, target_type, target_id, details)
      VALUES (${actor}, ${assign ? 'role.assigned' : 'role.revoked'}, 'user', ${user.id},
        ${JSON.stringify({ role: code })}::jsonb)
    `);
  });
}

export async function saveTemplate(code:string,name:string,description:string,permissions:string[],actor:string) {
  const requested=[...new Set(permissions)].sort();
  await db.transaction(async(tx)=>{
    await tx.execute(sql`INSERT INTO app.permission_templates(code,name,description) VALUES (${code},${name},${description})
      ON CONFLICT(code) DO UPDATE SET name=excluded.name,description=excluded.description`);
    const before=(await tx.execute<{permission_code:string}>(sql`SELECT permission_code FROM app.template_permissions WHERE template_code=${code} ORDER BY permission_code`)).rows;
    await tx.execute(sql`DELETE FROM app.template_permissions WHERE template_code=${code}`);
    if (requested.length) {
      const written=await tx.execute(sql`INSERT INTO app.template_permissions(template_code,permission_code)
        SELECT ${code},code FROM app.permissions WHERE delegable AND code IN (${sql.join(requested.map(permission=>sql`${permission}`),sql`, `)}) RETURNING permission_code`);
      if(written.rows.length!==requested.length)throw new HTTPException(400,{message:'Choose delegable permissions from the list.'});
    }
    await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id,details)
      VALUES (${actor},'template.saved','permission_template',${code},${JSON.stringify({before:before.map(item=>item.permission_code),after:requested})}::jsonb)`);
  });
}

export async function accountAccess(email:string,showPermissions:boolean) {
  const [user]=(await db.execute<{id:string;name:string;email:string;verified:boolean}>(sql`
    SELECT id,name,email,"emailVerified" AS verified FROM public."user" WHERE lower(email)=${email} LIMIT 1
  `)).rows;
  if(!user)throw new HTTPException(404,{message:'No user with that email.'});
  if(!showPermissions)return user;
  const [{rows:roles},{rows:permissions}]=await Promise.all([
    db.execute<{name:string}>(sql`SELECT r.name FROM app.roles r LEFT JOIN app.user_roles u ON u.role_code=r.code AND u.user_id=${user.id}
      WHERE r.code='customer' OR u.user_id IS NOT NULL ORDER BY r.name`),
    db.execute<{label:string}>(sql`SELECT label FROM app.permissions WHERE app.has_permission(${user.id},code) ORDER BY area,label`),
  ]);
  return {...user,roles:roles.map(item=>item.name),permissions:permissions.map(item=>item.label)};
}
