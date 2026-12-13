import { NextResponse, type NextRequest } from 'next/server';

/** Tells the browser to run only our own scripts (each page load has a new secret number) and talk only to our own site. */
export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64'), dev = process.env.NODE_ENV !== 'production';
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://tile.openstreetmap.org", "font-src 'self'", `connect-src 'self'${dev ? ' ws:' : ''}`,
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"
  ].join('; ');
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce); headers.set('content-security-policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('content-security-policy', csp);
  return res;
}
export const config = { matcher: ['/((?!api|_next/static|_next/image|.*\\.(?:png|svg|js|webmanifest)$).*)'] };
