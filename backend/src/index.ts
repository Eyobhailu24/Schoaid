import { serve } from '@hono/node-server';
import { app } from './app.ts';
import { serverEnv } from './config/env.ts';
import { pool } from './db/client.ts';

const server=serve({fetch:app.fetch,port:serverEnv().PORT,hostname:process.env.HOST||'127.0.0.1'},info=>{
 console.log(`Schoaid API listening on port ${info.port}`);
});
const shutdown=()=>server.close(()=>{void pool.end();});
process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
