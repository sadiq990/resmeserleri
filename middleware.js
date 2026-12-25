// Asks for a password when SITE_PASSWORD is set in Vercel. Without it the site is open.
import { next } from '@vercel/functions';
import { mayEnter } from './lib/gate.mjs';

export const config = { runtime: 'nodejs' };

export default function middleware(request) {
  if (mayEnter(request.headers.get('authorization'), process.env.SITE_PASSWORD)) return next();
  return new Response('Password needed', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Tablo", charset="UTF-8"', 'Cache-Control': 'no-store' } });
}
