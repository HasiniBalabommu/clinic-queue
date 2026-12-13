import { api } from '@/lib/api';
import { openBytes } from '@/lib/crypto';
import { notFound } from '@/lib/errors';
import { readRx } from '@/lib/rx';

export const GET = api({ who: 'user' }, async ({ me, params }) => {
  const { raw } = await readRx(me, params.id);
  if (!raw.fileEnc || !raw.fileType) throw notFound();
  const ext = raw.fileType === 'application/pdf' ? 'pdf' : raw.fileType === 'image/png' ? 'png' : 'jpg';
  return new Response(new Uint8Array(openBytes(raw.fileEnc, 'file:' + raw.appointmentId)), {
    headers: { 'Content-Type': raw.fileType, 'Content-Disposition': `attachment; filename="prescription.${ext}"`, 'Cache-Control': 'private, no-store' }
  });
});
