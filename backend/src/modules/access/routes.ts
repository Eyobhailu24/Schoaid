import { Hono } from 'hono';
import { createCode } from '../../db/identifiers.ts';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { registerRoute } from '../../routes/register.ts';
import { userId } from '../users/schemas.ts';
import { listUsers,readUser } from '../users/service.ts';
import { assignmentInput,roleCode,roleInput,templateInput,createRoleInput,createTemplateInput } from './schemas.ts';
import { accessCatalog,assignRole,deleteAccess,listAccess,saveRole,saveTemplate } from './service.ts';
export const accessRoutes = new Hono();
const route = registerRoute(accessRoutes);
route({
    method: 'post', path: '/admin/roles', summary: 'Create a custom role with an automatically generated identifier', input: createRoleInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, 'staff.enter', 'roles.manage'), input = await body(c, createRoleInput),code=createCode('role');
    await saveRole(code, input.name, input.permissions, actor.id, input.description, true);
    return c.json({ id: code });
});
route({
    method: 'post', path: '/admin/templates', summary: 'Create a permission template with an automatically generated identifier', input: createTemplateInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, 'staff.enter', 'roles.manage'), input = await body(c, createTemplateInput),code=createCode('tpl');
    await saveTemplate(code, input.name, input.description, input.permissions, actor.id, true);
    return c.json({ id: code });
});
route({
    method: 'get', path: '/admin/access/users', summary: 'Search users for role assignment', query: listQuery, authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'roles.manage');
    return c.json(await listUsers(valid(listQuery, c.req.query())));
});
route({
    method: 'get', path: '/admin/access/users/:userId', summary: 'Read a user for role assignment', authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'roles.manage');
    return c.json(await readUser(valid(userId, c.req.param('userId'))));
});
for (const kind of ['roles', 'templates'] as const) {
    route({
        method: 'get', path: `/admin/${kind}`, summary: `Search ${kind}`, query: listQuery, authenticated: true
    }, async (c) => {
        await requireUser(c, 'staff.enter', 'roles.manage');
        return c.json(await listAccess(kind, valid(listQuery, c.req.query())));
    });
    route({
        method: 'delete', path: `/admin/${kind}/:code`, summary: `Delete a custom ${kind === 'roles' ? 'role' : 'template'}`, authenticated: true
    }, async (c) => {
        const actor = await requireUser(c, 'staff.enter', 'roles.manage');
        await deleteAccess(kind, valid(roleCode, c.req.param('code')), actor.id);
        return c.json({ deleted: true });
    });
}
route({
    method: 'get', path: '/admin/access', summary: 'List roles and permission templates', authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'roles.manage');
    return c.json(await accessCatalog());
});
route({
    method: 'put', path: '/admin/roles', summary: 'Create or update a custom role', input: roleInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'roles.manage');
    const input = await body(c, roleInput);
    await saveRole(input.code, input.name, input.permissions, user.id, input.description);
    return c.json({ code: input.code });
});
route({
    method: 'put', path: '/admin/templates', summary: 'Create or edit a permission template', input: templateInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'roles.manage');
    const input = await body(c, templateInput);
    await saveTemplate(input.code, input.name, input.description, input.permissions, user.id);
    return c.json({ code: input.code });
});
route({
    method: 'put', path: '/admin/assignments', summary: 'Assign or revoke a staff role', input: assignmentInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'roles.assign');
    const input = await body(c, assignmentInput);
    await assignRole(input.email.toLowerCase(), input.role, input.assign, user.id);
    return c.json({ assigned: input.assign });
});
