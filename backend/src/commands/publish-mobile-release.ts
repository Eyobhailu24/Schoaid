import { parseArgs } from 'node:util';
import { readFile, realpath, stat, open } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { db, pool } from '../db/client.ts';
import { manifest, installUrl } from '../modules/mobile-releases/schemas.ts';
import { privateBucket, uploadReleaseArtifact } from '../integrations/storage.ts';
const { values } = parseArgs({
  options: {
    manifest: { type: 'string' },
    'ios-url': { type: 'string' },
    'google-play-url': { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
  },
});
try {
  if (!values.manifest) throw new Error('Use --manifest path/to/release.json.');
  const manifestPath = await realpath(values.manifest),
    root = path.dirname(manifestPath),
    data = manifest.parse(JSON.parse(await readFile(manifestPath, 'utf8')));
  const ios = values['ios-url'] ? installUrl.parse(values['ios-url']) : null,
    play = values['google-play-url'] ? installUrl.parse(values['google-play-url']) : null;
  if (
    (ios && new URL(ios).hostname === 'play.google.com') ||
    (play && new URL(play).hostname !== 'play.google.com')
  )
    throw new Error('Installation URL belongs to the wrong platform.');
  for (const item of data.files) {
    const file = await realpath(path.resolve(root, item.file));
    if (!file.startsWith(root + path.sep))
      throw new Error('Artifact must stay inside its release folder.');
    if (path.extname(file) !== '.' + item.format || (await stat(file)).size !== item.size)
      throw new Error('Artifact type or size does not match the manifest.');
    const handle = await open(file, 'r'),
      signature = Buffer.alloc(4);
    try {
      await handle.read(signature, 0, 4, 0);
    } finally {
      await handle.close();
    }
    if (!signature.equals(Buffer.from([80, 75, 3, 4])))
      throw new Error('Expected an Android/iOS ZIP-based application archive.');
    const digest = createHash('sha256');
    for await (const chunk of createReadStream(file)) digest.update(chunk);
    if (digest.digest('hex') !== item.sha256) throw new Error('Artifact checksum does not match.');
    if (values['dry-run']) {
      console.log('Validated ' + item.platform + ' ' + item.distribution + ' ' + item.version);
      continue;
    }
    const address = {
      ...privateBucket(),
      key:
        'releases/mobile/' +
        item.platform +
        '/' +
        item.distribution +
        '/' +
        item.version +
        '/' +
        item.sha256 +
        '/schoaid.' +
        item.format,
    };
    const mime =
      item.format === 'apk'
        ? 'application/vnd.android.package-archive'
        : 'application/octet-stream';
    await uploadReleaseArtifact(address, file, item.size, item.sha256, mime);
    const link = item.platform === 'ios' ? ios : item.distribution === 'store' ? play : null;
    const published = (item.platform === 'android' && item.distribution === 'direct') || !!link;
    await db.execute(sql`INSERT INTO app.mobile_releases(platform,distribution,version,build_id,commit_sha,format,provider,bucket,object_key,size_bytes,sha256,install_url,published)
   VALUES(${item.platform},${item.distribution},${item.version},${item.buildId},${item.commit},${item.format},${address.provider},${address.bucket},${address.key},${item.size},${item.sha256},${link},${published})
   ON CONFLICT(platform,distribution,version,sha256) DO UPDATE SET provider=excluded.provider,bucket=excluded.bucket,object_key=excluded.object_key,install_url=COALESCE(excluded.install_url,app.mobile_releases.install_url),published=app.mobile_releases.published OR excluded.published`);
    console.log(
      (published ? 'Published ' : 'Archived ') +
        item.platform +
        ' ' +
        item.distribution +
        ' ' +
        item.version,
    );
  }
} finally {
  await pool.end();
}
