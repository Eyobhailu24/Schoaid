import { serve } from '@hono/node-server';
import { app } from './app.ts';
import { serverEnv } from './config/env.ts';
import { pool } from './db/client.ts';

const hostname = process.env.HOST?.trim() || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
const server = serve(
  {
    fetch: app.fetch,
    port: serverEnv().PORT,
    hostname,
  },
  (info) => {
    console.log(
      `Schoaid API listening on ${hostname}:${info.port}`,
    );
  },
);
const shutdown = () =>
  server.close(() => {
    void pool.end();
  });
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
