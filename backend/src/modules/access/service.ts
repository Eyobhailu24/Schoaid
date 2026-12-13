import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { listPage,type ListQuery } from '../../routes/list.ts';
export async function listAccess(kind: 'roles' | 'templates', query: ListQuery) {
    const table = kind === 'roles' ? sql `app.roles` : sql `app.permission_templates`;
    return listPage(sql `SELECT code AS id,code,name,description FROM ${table}`, query, ['name', 'code'], ['name', 'code', 'description']);
}
export async function deleteAccess(kind: 'roles' | 'templates', code: string, actor: string) {
    if (kind === 'roles' && ['admin', 'customer'].includes(code))
        throw new HTTPException(400, { message: 'Built-in roles cannot be deleted.' });
    await db.transaction(async (tx) => {
        const table = kind === 'roles' ? sql `app.roles` : sql `app.permission_templates`;
        if (!(await tx.execute(sql `SELECT code FROM ${table} WHERE code=${code} FOR UPDATE`)).rows.length)
            throw new HTTPException(404, { message: 'Item not found.' });
        if (kind === 'roles' && (await tx.execute(sql `SELECT 1 FROM app.user_roles WHERE role_code=${code} LIMIT 1`)).rows.length)
            throw new HTTPException(409, { message: 'Reassign or revoke this role from its users before deleting it.' });
        await tx.execute(sql `DELETE FROM ${table} WHERE code=${code}`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},${kind + '.deleted'},${kind},${code})`);
    });
}
export async function getCapabilities(userId: string) {
    return (await db.execute<{
        roadmaps: boolean;
        editRoadmaps: boolean;
        publishRoadmaps: boolean;
        roadmapMedia: boolean;
        manageUsers: boolean;
        knowledge: boolean;
        manageKnowledge: boolean;
        automation: boolean;
        manageAutomation: boolean;
        manageReviews: boolean;
        assignRoles: boolean;
        staff: boolean;
        catalog: boolean;
        edit: boolean;
        publish: boolean;
        roles: boolean;
        payments: boolean;
        reviews: boolean;
        paymentEvidence: boolean;
        paymentDecision: boolean;
        reviewFiles: boolean;
        reviewRespond: boolean;
        support: boolean;
        plans: boolean;
        refunds: boolean;
    }>(sql `
    SELECT app.has_permission(${userId}, 'roadmaps.read') AS roadmaps,
      app.has_permission(${userId}, 'roadmaps.edit') AS "editRoadmaps",
      app.has_permission(${userId}, 'roadmaps.publish') AS "publishRoadmaps",
      app.has_permission(${userId}, 'roadmaps.media.manage') AS "roadmapMedia",
      app.has_permission(${userId}, 'knowledge.read') AS knowledge,
      app.has_permission(${userId}, 'knowledge.manage') AS "manageKnowledge",
      app.has_permission(${userId}, 'automation.read') AS automation,
      app.has_permission(${userId}, 'automation.manage') AS "manageAutomation",
      app.has_permission(${userId}, 'users.manage') AS "manageUsers",
      app.has_permission(${userId}, 'reviews.manage') AS "manageReviews",
      app.has_permission(${userId}, 'roles.assign') AS "assignRoles",
      app.has_permission(${userId}, 'staff.enter') AS staff,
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
        db.execute(sql `
      SELECT r.code, r.name, r.description,
        ARRAY(SELECT permission_code FROM app.role_permissions WHERE role_code = r.code ORDER BY permission_code) AS permissions
      FROM app.roles r ORDER BY r.code
    `),
        db.execute(sql `SELECT code, area, label, description FROM app.permissions WHERE delegable ORDER BY area, label`),
        db.execute(sql `
      SELECT t.code, t.name, t.description,
        ARRAY(SELECT permission_code FROM app.template_permissions WHERE template_code = t.code ORDER BY permission_code) AS permissions
      FROM app.permission_templates t ORDER BY t.name
    `),
    ]);
    return { roles: roles.rows, permissions: permissions.rows, templates: templates.rows };
}
export async function saveRole(code: string, name: string, permissions: string[], actor: string, description = '', createOnly = false) {
    if (['admin', 'customer'].includes(code))
        throw new HTTPException(400, { message: 'Built-in roles are fixed.' });
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${'role:' + code},25))`);
        if (createOnly && (await tx.execute(sql `SELECT 1 FROM app.roles WHERE code=${code}`)).rows.length)
            throw new HTTPException(409, { message: 'A role with this code already exists.' });
        await tx.execute(sql `
      INSERT INTO app.roles (code, name, description) VALUES (${code}, ${name}, ${description})
      ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description
    `);
        const before = await tx.execute<{
            permission_code: string;
        }>(sql `
      SELECT permission_code FROM app.role_permissions WHERE role_code = ${code} ORDER BY permission_code
    `);
        const requested = [...new Set(permissions)].sort();
        if (requested.length) {
            const list = sql.join(requested.map((permission) => sql `${permission}`), sql `, `);
            const valid = await tx.execute(sql `SELECT code FROM app.permissions WHERE delegable AND code IN (${list})`);
            if (valid.rows.length !== requested.length)
                throw new HTTPException(400, { message: 'Choose permissions from the list.' });
            await tx.execute(sql `DELETE FROM app.role_permissions WHERE role_code = ${code}`);
            await tx.execute(sql `
        INSERT INTO app.role_permissions (role_code, permission_code)
        SELECT ${code}, p.code FROM app.permissions p WHERE p.delegable AND p.code IN (${list})
      `);
        }
        else {
            await tx.execute(sql `DELETE FROM app.role_permissions WHERE role_code = ${code}`);
        }
        await tx.execute(sql `
      INSERT INTO app.audit_log (actor_user_id, action, target_type, target_id, details)
      VALUES (${actor}, 'role.saved', 'role', ${code},
        ${JSON.stringify({ before: before.rows.map(({ permission_code }) => permission_code), after: requested })}::jsonb)
    `);
    });
}
export async function assignRole(email: string, code: string, assign: boolean, actor: string) {
    if (code === 'customer')
        throw new HTTPException(400, { message: 'Every account already has Customer access.' });
    await db.transaction(async (tx) => {
        const user = (await tx.execute<{
            id: string;
        }>(sql `SELECT id FROM public."user" WHERE email = ${email}`)).rows[0];
        if (!user)
            throw new HTTPException(404, { message: 'No user with that email.' });
        const role = await tx.execute(sql `SELECT code FROM app.roles WHERE code = ${code}`);
        if (!role.rows.length)
            throw new HTTPException(404, { message: 'Role not found.' });
        if (assign && (await tx.execute(sql `SELECT 1 FROM app.user_controls WHERE user_id=${user.id} AND status<>'active'`)).rows.length)
            throw new HTTPException(409, { message: 'Reactivate the account before assigning roles.' });
        if (code === 'admin') {
            await tx.execute(sql `SELECT pg_advisory_xact_lock(21993011)`);
            if (!assign && (await tx.execute(sql `SELECT 1 FROM app.user_roles r LEFT JOIN app.user_controls c ON c.user_id=r.user_id WHERE r.role_code='admin' AND r.user_id<>${user.id} AND COALESCE(c.status,'active')='active' LIMIT 1`)).rows.length === 0) {
                throw new HTTPException(409, { message: 'At least one Admin must remain.' });
            }
        }
        const changed = assign
            ? await tx.execute(sql `
          INSERT INTO app.user_roles (user_id, role_code, assigned_by) VALUES (${user.id}, ${code}, ${actor})
          ON CONFLICT DO NOTHING RETURNING role_code
        `)
            : await tx.execute(sql `DELETE FROM app.user_roles WHERE user_id = ${user.id} AND role_code = ${code} RETURNING role_code`);
        if (!changed.rows.length)
            return;
        await tx.execute(sql `
      INSERT INTO app.audit_log (actor_user_id, action, target_type, target_id, details)
      VALUES (${actor}, ${assign ? 'role.assigned' : 'role.revoked'}, 'user', ${user.id},
        ${JSON.stringify({ role: code })}::jsonb)
    `);
    });
}
export async function saveTemplate(code: string, name: string, description: string, permissions: string[], actor: string, createOnly = false) {
    const requested = [...new Set(permissions)].sort();
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${'template:' + code},25))`);
        if (createOnly && (await tx.execute(sql `SELECT 1 FROM app.permission_templates WHERE code=${code}`)).rows.length)
            throw new HTTPException(409, { message: 'A template with this code already exists.' });
        await tx.execute(sql `INSERT INTO app.permission_templates(code,name,description) VALUES (${code},${name},${description})
      ON CONFLICT(code) DO UPDATE SET name=excluded.name,description=excluded.description`);
        const before = (await tx.execute<{
            permission_code: string;
        }>(sql `SELECT permission_code FROM app.template_permissions WHERE template_code=${code} ORDER BY permission_code`)).rows;
        await tx.execute(sql `DELETE FROM app.template_permissions WHERE template_code=${code}`);
        if (requested.length) {
            const written = await tx.execute(sql `INSERT INTO app.template_permissions(template_code,permission_code)
        SELECT ${code},code FROM app.permissions WHERE delegable AND code IN (${sql.join(requested.map(permission => sql `${permission}`), sql `, `)}) RETURNING permission_code`);
            if (written.rows.length !== requested.length)
                throw new HTTPException(400, { message: 'Choose delegable permissions from the list.' });
        }
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id,details)
      VALUES (${actor},'template.saved','permission_template',${code},${JSON.stringify({ before: before.map(item => item.permission_code), after: requested })}::jsonb)`);
    });
}
export async function accountAccess(email: string, showPermissions: boolean) {
    const [user] = (await db.execute<{
        id: string;
        name: string;
        email: string;
        verified: boolean;
    }>(sql `
    SELECT id,name,email,"emailVerified" AS verified FROM public."user" WHERE lower(email)=lower(${email}) LIMIT 1
  `)).rows;
    if (!user)
        throw new HTTPException(404, { message: 'No user with that email.' });
    if (!showPermissions)
        return user;
    const [{ rows: roles }, { rows: permissions }] = await Promise.all([
        db.execute<{
            name: string;
        }>(sql `SELECT r.name FROM app.roles r LEFT JOIN app.user_roles u ON u.role_code=r.code AND u.user_id=${user.id}
      WHERE r.code='customer' OR u.user_id IS NOT NULL ORDER BY r.name`),
        db.execute<{
            label: string;
        }>(sql `SELECT label FROM app.permissions WHERE app.has_permission(${user.id},code) ORDER BY area,label`),
    ]);
    return { ...user, roles: roles.map(item => item.name), permissions: permissions.map(item => item.label) };
}
