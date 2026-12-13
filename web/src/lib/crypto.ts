import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

// AES-256-GCM. Stored as: version (1 byte) | iv (12) | tag (16) | ciphertext.
// `context` ties the data to its record, so a value copied to another row will not open.
function key() {
  const k = Buffer.from(process.env.DATA_KEY || '', 'base64');
  if (k.length !== 32) throw new Error('DATA_KEY must be 32 bytes in base64. Run: npm run keys');
  return k;
}
export function sealBytes(data: Buffer, context: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), body]);
}
export function openBytes(sealed: Buffer, context: string): Buffer {
  const s = Buffer.from(sealed);
  if (s[0] !== 1) throw new Error('Unknown encryption version');
  const d = createDecipheriv('aes-256-gcm', key(), s.subarray(1, 13));
  d.setAAD(Buffer.from(context));
  d.setAuthTag(s.subarray(13, 29));
  return Buffer.concat([d.update(s.subarray(29)), d.final()]);
}
export const seal = (value: unknown, context: string) => sealBytes(Buffer.from(JSON.stringify(value)), context);
export const open = <T>(sealed: Buffer, context: string): T => JSON.parse(openBytes(sealed, context).toString('utf8'));
