import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createReadStream } from 'node:fs';
import { HTTPException } from 'hono/http-exception';

export type StorageProvider = 'aws_s3' | 'cloudflare_r2';
type BlobAddress = { provider: StorageProvider; bucket: string; key: string };
const clients = new Map<StorageProvider, S3Client>();
export const maxUploadBytes = 10 * 1024 * 1024;

function storageClient(provider: StorageProvider) {
  const old = clients.get(provider);
  if (old) return old;
  const input = provider === 'aws_s3'
    ? (process.env.AWS_REGION?.trim() ? { region: process.env.AWS_REGION.trim() } : null)
    : (process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY ? {
      region: 'auto', endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
    } : null);
  if (!input) throw new HTTPException(503, { message: 'File storage is temporarily unavailable.' });
  const client = new S3Client({ ...input, requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED' });
  clients.set(provider, client);
  return client;
}

export function privateBucket() {
  const mode = process.env.AWS_MODE?.trim() || 'false';
  if (mode !== 'true' && mode !== 'false') throw new Error('AWS_MODE must be true or false.');
  const provider = mode === 'true' ? 'aws_s3' : 'cloudflare_r2';
  const bucket = (mode === 'true' ? process.env.AWS_S3_PRIVATE_BUCKET : process.env.R2_PRIVATE_BUCKET)?.trim();
  if (!bucket) throw new HTTPException(503, { message: 'File storage is temporarily unavailable.' });
  return { provider, bucket } as const;
}

export function uploadUrl(address: BlobAddress, mime: string) {
  return getSignedUrl(storageClient(address.provider), new PutObjectCommand({
    Bucket: address.bucket, Key: address.key, ContentType: mime, IfNoneMatch: '*',
  }), { expiresIn: 300, signableHeaders: new Set(['content-type', 'if-none-match']) });
}

export function downloadUrl(address: BlobAddress, mime: string, inline = false, filename?:string) {
  if(filename&&!/^[A-Za-z0-9._-]+$/.test(filename))throw new Error('Invalid download filename.');
  return getSignedUrl(storageClient(address.provider), new GetObjectCommand({
    Bucket: address.bucket, Key: address.key, ResponseContentType: mime, ResponseContentDisposition: inline ? 'inline' : filename?'attachment; filename="'+filename+'"':'attachment',
    ResponseCacheControl: 'private, no-store',
  }), { expiresIn: inline ? 300 : 60 });
}

export async function readBlob(address: BlobAddress, size?: number, limit = maxUploadBytes) {
  const client = storageClient(address.provider);
  const head = await client.send(new HeadObjectCommand({ Bucket: address.bucket, Key: address.key }), { abortSignal: AbortSignal.timeout(8000) });
  if (!head.ContentLength || head.ContentLength > limit || (size && head.ContentLength !== size)) {
    throw new HTTPException(400, { message: 'The uploaded file has an unexpected size.' });
  }
  const response = await client.send(new GetObjectCommand({
    Bucket: address.bucket, Key: address.key, IfMatch: head.ETag,
  }), { abortSignal: AbortSignal.timeout(limit > maxUploadBytes ? 60000 : 10000) });
  if (!response.Body) throw new HTTPException(404, { message: 'File missing.' });
  const parts: Buffer[] = [];
  let total = 0;
  for await (const raw of response.Body as AsyncIterable<Uint8Array>) {
    total += raw.byteLength;
    if (total > head.ContentLength || total > limit) throw new HTTPException(400, { message: 'File exceeds the permitted size.' });
    parts.push(Buffer.from(raw));
  }
  if (total !== head.ContentLength) throw new HTTPException(400, { message: 'Upload is incomplete.' });
  return Buffer.concat(parts);
}

export async function sealedBlobMatches(address:BlobAddress,size:number,sha256:string){
  const head=await storageClient(address.provider).send(new HeadObjectCommand({Bucket:address.bucket,Key:address.key}),{abortSignal:AbortSignal.timeout(8000)});
  return head.ContentLength===size&&head.Metadata?.sha256===sha256;
}

export async function sealBlob(address: BlobAddress, mime: string, content: Buffer,sha256?:string) {
  await storageClient(address.provider).send(new PutObjectCommand({
    Bucket: address.bucket, Key: address.key, ContentType: mime, Body: content, IfNoneMatch: '*',...(sha256?{Metadata:{sha256}}:{}),
  }), { abortSignal: AbortSignal.timeout(content.length > maxUploadBytes ? 60000 : 10000) });
}

export async function uploadReleaseArtifact(address:BlobAddress,file:string,size:number,sha256:string,mime:string){
 try {await storageClient(address.provider).send(new PutObjectCommand({Bucket:address.bucket,Key:address.key,Body:createReadStream(file),ContentLength:size,ContentType:mime,Metadata:{sha256},IfNoneMatch:'*',CacheControl:'private, no-store'}),{abortSignal:AbortSignal.timeout(300000)});}
 catch(error){if((error as {$metadata?:{httpStatusCode?:number}}).$metadata?.httpStatusCode!==412)throw error;if(!(await sealedBlobMatches(address,size,sha256)))throw new Error('A different artifact already exists at this release key.');}
}
export async function removeBlob(address: BlobAddress) {
  await storageClient(address.provider).send(new DeleteObjectCommand({ Bucket: address.bucket, Key: address.key }), {
    abortSignal: AbortSignal.timeout(8000),
  });
}
