import { sql } from 'drizzle-orm';
import { db, pool } from '../../db/client.ts';

const id = process.argv[2];
if (!id) throw new Error('Usage: npm run admin:grant -- <existing-user-id>');

try {
  const result = await db.execute(sql`
    WITH account AS (SELECT id FROM public."user" WHERE id = ${id}),
    grant_role AS (
      INSERT INTO app.user_roles (user_id, role_code) SELECT id, 'admin' FROM account
      ON CONFLICT DO NOTHING RETURNING user_id
    )
    INSERT INTO app.audit_log (action, target_type, target_id, details)
    SELECT 'admin.bootstrapped', 'user', user_id, '{"role":"admin"}' FROM grant_role
    RETURNING target_id
  `);
  if (!result.rows.length) {
    const account = await db.execute(sql`SELECT id FROM public."user" WHERE id = ${id}`);
    if (!account.rows.length) throw new Error('Account not found.');
    console.log('This account already has Admin access.');
  } else {
    console.log('Admin access granted.');
  }
} finally {
  await pool.end();
}
