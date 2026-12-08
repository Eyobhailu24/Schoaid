import type { Context,Hono } from 'hono';
import { endpoints,type Description } from './openapi.ts';
export function registerRoute(router: Hono) {
    return (info: Description, handler: (c: Context) => Promise<Response>) => {
        endpoints.push(info);
        router.on(info.method.toUpperCase(), info.path, handler);
    };
}
