import { HTTPException } from 'hono/http-exception';
import { downloadUrl } from '../../integrations/storage.ts';
import { latestReleaseRows, downloadReleaseRow } from './repository.ts';
export async function latestReleases() {
  const rows = await latestReleaseRows();
  const view = (platform: string, distribution: string) => {
    const r = rows.find((x) => x.platform === platform && x.distribution === distribution);
    return r
      ? {
          id: r.id,
          version: r.version,
          size: Number(r.size),
          sha256: r.sha256,
          installUrl: r.installUrl,
          publishedAt: new Date(r.publishedAt).toISOString(),
        }
      : null;
  };
  return {
    android: view('android', 'direct'),
    ios: view('ios', 'store'),
    googlePlay: view('android', 'store'),
  };
}
export async function releaseDownload(id: string) {
  const row = await downloadReleaseRow(id);
  if (!row) throw new HTTPException(404, { message: 'This app release is not available.' });
  return downloadUrl(
    row,
    'application/vnd.android.package-archive',
    false,
    'schoaid-' + row.version + '.apk',
  );
}
