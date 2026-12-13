import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';
import { load } from 'cheerio';
export function publicIpv4(address: string) {
  const p = address.split('.').map(Number);
  return (
    isIP(address) === 4 &&
    p[0] > 0 &&
    p[0] < 224 &&
    p[0] !== 10 &&
    p[0] !== 127 &&
    !(p[0] === 169 && p[1] === 254) &&
    !(p[0] === 172 && p[1] >= 16 && p[1] <= 31) &&
    !(p[0] === 192 && (p[1] === 168 || p[1] === 0)) &&
    !(p[0] === 100 && p[1] >= 64 && p[1] <= 127) &&
    !(p[0] === 198 && (p[1] === 18 || p[1] === 19))
  );
}
export async function sourcePage(value: string, depth = 0): Promise<string> {
  const url = new URL(value);
  if (
    url.protocol !== 'https:' ||
    (url.port && url.port !== '443') ||
    url.username ||
    url.password ||
    isIP(url.hostname) ||
    /\.(?:internal|local|localhost)$/i.test(url.hostname) ||
    !url.hostname.includes('.')
  )
    throw new Error('Unsupported official source address.');
  const addresses = await lookup(url.hostname, { all: true, family: 4 });
  if (!addresses.length || addresses.some((a) => !publicIpv4(a.address)))
    throw new Error('Nonpublic official source address.');
  const response = await new Promise<{
    status: number;
    location?: string;
    type: string;
    body: string;
  }>((resolve, reject) => {
    const req = request(
      url,
      {
        family: 4,
        lookup: (_host, _opts, cb) => cb(null, addresses[0].address, 4),
        headers: {
          accept: 'text/html',
          'user-agent': 'Schoaid Roadmap Source Monitor/1.0',
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > 1048576) {
            req.destroy(new Error('Source exceeds 1 MB.'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            location: res.headers.location,
            type: res.headers['content-type'] ?? '',
            body: Buffer.concat(chunks).toString('utf8'),
          }),
        );
        res.on('error', reject);
      },
    );
    req.setTimeout(12000, () => req.destroy(new Error('Source timed out.')));
    req.on('error', reject);
    req.end();
  });
  if (
    [301, 302, 303, 307, 308].includes(response.status) &&
    response.location &&
    depth < 3
  )
    return sourcePage(new URL(response.location, url).href, depth + 1);
  if (response.status !== 200 || !response.type.includes('text/html'))
    throw new Error('Source needs manual review.');
  const $ = load(response.body);
  $('script,style,nav,footer,form,input').remove();
  return (
    $('main').text().trim().slice(0, 30000) ||
    $('body').text().trim().slice(0, 30000)
  );
}
