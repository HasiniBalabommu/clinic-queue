/** An error whose message is safe to show to the person using the site. */
export class AppError extends Error {
  constructor(public status: number, public code: string, public en: string, public hi: string = en) { super(en); }
}
export const notFound = () => new AppError(404, 'not_found', 'Not found.', 'नहीं मिला।');
export const forbidden = () => new AppError(403, 'forbidden', 'You do not have access to this.', 'आपको इसकी अनुमति नहीं है।');

/** What may go in server logs: the kind of failure, never the values people typed. Database errors carry those in their message. */
export function safeLog(e: unknown): string {
  if (!(e instanceof Error)) return 'unknown error';
  const c = (e.cause ?? e) as { code?: string; constraint?: string; name?: string };
  if ('query' in e || 'detail' in (e.cause as object ?? {})) return `database error ${c.code ?? c.name ?? ''} ${c.constraint ?? ''}`.trim();
  return `${e.name}${c.code ? ' ' + c.code : ''}: ${e.message.split('\n')[0].slice(0, 200)}`.replace(/[^\s@<>"']+@[^\s@<>"']+/g, '[email]');
}
