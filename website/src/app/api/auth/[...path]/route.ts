import type { NextRequest } from 'next/server';

async function forward(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const backend = (process.env.BACKEND_URL || 'http://localhost:4000').replace(/\/+$/, '');
  const headers = new Headers(request.headers);
  for (const key of ['host', 'connection', 'content-length', 'accept-encoding']) headers.delete(key);
  let body: ArrayBuffer | undefined;
  if (request.body && !['GET', 'HEAD'].includes(request.method)) {
    const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
    while (true) {
      const next = await reader.read(); if (next.done) break;
      size += next.value.byteLength;
      if (size > 256_000) { await reader.cancel(); return Response.json({ error: 'Request is too large.' }, { status: 413 }); }
      chunks.push(next.value);
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    body = bytes.buffer;
  }
  try {
    const response = await fetch(`${backend}/api/auth/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`, {
      method: request.method, headers, body, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(30_000),
    });
    const outgoing = new Headers(response.headers);
    outgoing.delete('content-encoding'); outgoing.delete('content-length');
    outgoing.set('Cache-Control', 'private, no-store'); outgoing.set('Referrer-Policy', 'no-referrer');
    return new Response(response.body, { status: response.status, headers: outgoing });
  } catch {
    return Response.json({ error: 'Sign-in is temporarily unavailable. Try again.' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } });
  }
}

export { forward as GET, forward as POST };
