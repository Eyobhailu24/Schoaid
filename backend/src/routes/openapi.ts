import type { Context } from 'hono';
import { z } from 'zod';
export type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';
export type Description = {
    method: Method;
    path: string;
    summary: string;
    input?: z.ZodType;
    authenticated?: boolean;
    query?: z.ZodObject;
    response?: z.ZodType;
};
export const endpoints: Description[] = [];
export function openApi(c: Context) {
    const paths: Record<string, Record<string, object>> = {};
    for (const endpoint of endpoints) {
        const path = endpoint.path.replace(/:(\w+)/g, '{$1}');
        paths[path] ??= {};
        paths[path][endpoint.method] = {
            summary: endpoint.summary,
            ...(endpoint.authenticated ? { security: [{ session: [] }] } : {}),
            parameters: [
                ...Array.from(path.matchAll(/\{(\w+)\}/g), ([, name]) => ({
                    name, in: 'path', required: true, schema: { type: 'string', ...(['slug', 'ref', 'code', 'userId', 'sessionId'].includes(name) ? {} : { format: 'uuid' }) },
                })),
                ...(endpoint.query ? Object.entries(z.toJSONSchema(endpoint.query, { io: 'input' }).properties ?? {}).map(([name, schema]) => ({
                    name, in: 'query', required: false, schema,
                })) : []),
            ],
            ...(endpoint.input ? { requestBody: {
                    required: true, content: { 'application/json': { schema: z.toJSONSchema(endpoint.input, { io: 'input' }) } },
                } } : {}),
            responses: {
                '200': { description: 'Success', ...(endpoint.response ? {content:{'application/json':{schema:z.toJSONSchema(endpoint.response)}}} : {}) },
                default: { description: 'Request failed', content: { 'application/json': { schema: {
                                type: 'object', required: ['error'], properties: { error: { type: 'string' } },
                            } } } },
            },
        };
    }
    return c.json({
        openapi: '3.1.0', info: { title: 'Schoaid API', version: '1.0.0' },
        servers: [{ url: '/api/v1' }], paths,
        components: { securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'better-auth.session_token' } } },
    });
}
