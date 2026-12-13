import { createHash, randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { downloadUrl, privateBucket, readBlob, removeBlob, sealBlob, uploadUrl, type StorageProvider } from '../../integrations/storage.ts';

type Upload = {
  id: string; provider: StorageProvider; bucket: string; key: string; mime: string;
  size: number; status: string; purpose: string; expired: boolean;
};

async function ownedUpload(id: string, owner: string) {
  return (await db.execute<Upload>(sql`SELECT id,storage_provider AS provider,bucket,object_key AS key,content_type AS mime,
    size_bytes::int AS size,status,purpose,expires_at<now() AS expired FROM app.files
    WHERE id=${id} AND uploaded_by=${owner}`)).rows[0];
}

export async function beginUpload(owner: string, purpose: 'payment_proof' | 'premium_review', mime: string, size: number) {
  if (purpose === 'payment_proof' && mime === 'application/pdf') throw new HTTPException(400, { message: 'Choose a PNG or JPEG receipt.' });
  const { provider, bucket } = privateBucket();
  const id = randomUUID();
  const key = `staging/${id}`;
  const url = await uploadUrl({ provider, bucket, key }, mime);
  await db.execute(sql`INSERT INTO app.files (id,uploaded_by,storage_provider,bucket,object_key,purpose,content_type,size_bytes,expires_at)
    VALUES (${id},${owner},${provider},${bucket},${key},${purpose},${mime},${size},now()+interval '20 minutes')`);
  return { id, url, headers: { 'Content-Type': mime, 'If-None-Match': '*' } };
}

function matchingSignature(bytes: Buffer, mime: string) {
  switch (mime) {
    case 'image/jpeg': return bytes.subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff]));
    case 'image/png': return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    case 'application/pdf': return bytes.subarray(0,5).toString('ascii') === '%PDF-';
    default: return false;
  }
}

export async function malwareScan(bytes: Buffer, timeout = 10000) {
  const endpoint = process.env.FILE_SCAN_URL?.trim();
  if (!endpoint) return false;
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1',...(process.env.FILE_SCAN_INTERNAL_HOST? [process.env.FILE_SCAN_INTERNAL_HOST]:[])].includes(url.hostname))) {
    throw new Error('FILE_SCAN_URL must use HTTPS or loopback.');
  }
  const response = await fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/octet-stream',
      ...(process.env.FILE_SCAN_TOKEN ? { Authorization: `Bearer ${process.env.FILE_SCAN_TOKEN}` } : {}) },
    body: new Uint8Array(bytes), signal: AbortSignal.timeout(timeout), redirect: 'error',
  });
  if (!response.ok) throw new HTTPException(503, { message: 'File scanning is temporarily unavailable.' });
  const result = await response.json();
  if (result.clean !== true) throw new HTTPException(400, { message: 'The uploaded file failed its safety check.' });
  return true;
}

export async function finalizeUpload(id: string, owner: string) {
  const upload = await ownedUpload(id, owner);
  if (!upload || upload.expired) throw new HTTPException(404, { message: 'Upload expired. Choose the file again.' });
  if (upload.status === 'ready') return { id, ready: true };
  const changed = await db.execute(sql`UPDATE app.files SET status='scanning' WHERE id=${id} AND uploaded_by=${owner}
    AND status='pending' RETURNING id`);
  if (!changed.rows.length) throw new HTTPException(409, { message: 'This upload is already being checked.' });
  try {
    const bytes = await readBlob(upload, upload.size);
    if (!matchingSignature(bytes, upload.mime)) throw new HTTPException(400, { message: 'The file does not match its declared type.' });
    const scanned = await malwareScan(bytes);
    if (!scanned && process.env.NODE_ENV === 'production') throw new HTTPException(503, { message: 'File scanning is temporarily unavailable.' });
    const key = `private/${upload.purpose}/${id}-${randomUUID()}`;
    await sealBlob({ ...upload, key }, upload.mime, bytes);
    await db.execute(sql`UPDATE app.files SET status='ready',object_key=${key},sha256=${createHash('sha256').update(bytes).digest('hex')},
      scan_reason=${scanned ? 'scan_passed' : 'development_type_check'},expires_at=now()+interval '24 hours' WHERE id=${id}`);
    await removeBlob(upload).catch(() => undefined);
    return { id, ready: true };
  } catch (error) {
    const rejected = error instanceof HTTPException && error.status === 400;
    await db.execute(sql`UPDATE app.files SET status=${rejected ? 'rejected' : 'pending'} WHERE id=${id} AND status='scanning'`);
    throw error;
  }
}

export async function privateFile(id: string) {
  const [file] = (await db.execute<Upload>(sql`SELECT id,storage_provider AS provider,bucket,object_key AS key,content_type AS mime,
    size_bytes::int AS size,status,purpose,false AS expired FROM app.files WHERE id=${id} AND status='ready'`)).rows;
  if (!file) throw new HTTPException(404, { message: 'File unavailable.' });
  return file;
}
export async function privateDownload(id: string) { const file = await privateFile(id); return downloadUrl(file, file.mime); }
