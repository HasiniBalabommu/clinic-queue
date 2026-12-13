import { fail } from '@/lib/api';
import { notFound } from '@/lib/errors';
import { codes, testCodes } from '@/lib/mail';

// Shows the login code while working on this PC without email set up. Off on any live site.
export async function GET(req: Request) {
  if (!testCodes()) return fail(notFound());
  return Response.json({ code: codes.get((new URL(req.url).searchParams.get('email') || '').toLowerCase()) ?? null });
}
