// Shows the sign-in page when SITE_PASSWORD is set in Vercel. Without it the site is open.
import { next } from '@vercel/functions';
import { mayEnter } from './lib/gate.mjs';
import { isOpen, loginPage } from './lib/login.mjs';

export const config = { runtime: 'nodejs' };

export default function middleware(request) {
  const url = new URL(request.url);
  if (isOpen(url) || mayEnter(request.headers.get('cookie'), process.env.SITE_PASSWORD)) return next();
  const headers = { 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' };
  if (url.pathname !== '/') return new Response('Password needed', { status: 401, headers });
  return new Response(loginPage(url.searchParams.has('wrong')), { headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}
