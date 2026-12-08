import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { auth } from '../auth/service.ts';
import { emailEnabled } from '../../integrations/email.ts';
import { emailPasswordEnabled } from '../../config/env.ts';

export async function accountSettings(userId:string,headers:Headers) {
  const [session,accounts,credentials]=await Promise.all([
    auth.api.getSession({headers}),
    auth.api.listUserAccounts({headers}),
    db.execute<{enabled:boolean}>(sql`SELECT EXISTS(SELECT 1 FROM public.account WHERE "userId"=${userId} AND "providerId"='credential' AND password IS NOT NULL) AS enabled`),
  ]);
  if(!session||session.user.id!==userId)throw new HTTPException(401,{message:'Sign in to continue.'});
  return {id:userId,name:session.user.name,email:session.user.email,emailVerified:session.user.emailVerified,
    hasPassword:credentials.rows[0].enabled,passwordEnabled:emailPasswordEnabled,emailEnabled:emailEnabled(),
    providers:[...new Set(accounts.map(account=>account.providerId))]};
}

export async function accountSessions(headers:Headers) {
  const [sessions,current]=await Promise.all([auth.api.listSessions({headers}),auth.api.getSession({headers})]);
  return sessions.map(session=>({id:session.id,current:session.id===current?.session.id,createdAt:session.createdAt,
    updatedAt:session.updatedAt,expiresAt:session.expiresAt,userAgent:session.userAgent??null,ipAddress:session.ipAddress??null}));
}

export async function revokeAccountSession(id:string,headers:Headers) {
  const [sessions,current]=await Promise.all([auth.api.listSessions({headers}),auth.api.getSession({headers})]);
  const session=sessions.find(session=>session.id===id);
  if(!session)throw new HTTPException(404,{message:'Session not found.'});
  if(session.id===current?.session.id)throw new HTTPException(400,{message:'Use sign out to end the current session.'});
  await auth.api.revokeSession({headers,body:{token:session.token}});
}
