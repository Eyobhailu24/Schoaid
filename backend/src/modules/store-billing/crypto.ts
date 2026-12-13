import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
const key = () => {
  const secret = process.env.STORE_BILLING_ENCRYPTION_KEY ?? '';
  if (!/^[a-f0-9]{64}$/i.test(secret))
    throw new Error('Configure the store billing encryption key.');
  return Buffer.from(secret, 'hex');
};
export const referenceHash = (value: string) => createHash('sha256').update(value).digest('hex');
export const googleAccountId = (token: string) => referenceHash('schoaid-store-account:' + token);
export function sealReference(value: string) {
  const nonce = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key(), nonce);
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString('base64');
}
export function openReference(value: string) {
  const bytes = Buffer.from(value, 'base64'),
    decipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
}
