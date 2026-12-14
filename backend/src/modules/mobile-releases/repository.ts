import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import type { StorageProvider } from '../../integrations/storage.ts';
export type Release = {
  id: string;
  platform: string;
  distribution: string;
  version: string;
  provider: StorageProvider;
  bucket: string;
  key: string;
  size: string;
  sha256: string;
  installUrl: string | null;
  publishedAt: Date | string;
};
type Executor = Pick<typeof db, 'execute'>;
const columns = sql`id,platform,distribution,version,provider,bucket,object_key AS key,size_bytes AS size,sha256,install_url AS "installUrl",published_at AS "publishedAt"`;
export async function latestReleaseRows(executor: Executor = db) {
  return (
    await executor.execute<Release>(
      sql`SELECT DISTINCT ON(platform,distribution) ${columns} FROM app.mobile_releases WHERE published ORDER BY platform,distribution,string_to_array(version,'.')::int[] DESC,published_at DESC LIMIT 3`,
    )
  ).rows;
}
export async function downloadReleaseRow(id: string, executor: Executor = db) {
  return (
    await executor.execute<Release>(
      sql`SELECT ${columns} FROM app.mobile_releases WHERE id=${id} AND platform='android' AND distribution='direct' AND format='apk' AND published`,
    )
  ).rows[0];
}
