#!/usr/bin/env node
// Tablo: personal picture wall. Run `npm start`, then open http://localhost:5200
// Binds to 127.0.0.1 only, unless started with --share.
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { createServer } from 'node:http';
import { dirname, extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { screenImage } from './lib/image.mjs';
import { fail, imageCandidates } from './lib/sources.mjs';
import { Store } from './lib/store.mjs';
import { FONT_DIR, THREE_DIR } from './lib/vendor.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 5200);
// `--share` lets others on the same network look. Only this computer can change the wall.
const SHARE = process.argv.includes('--share');
const lanAddresses = () => Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal).map((a) => a.address);
const isOwner = (req) => ['127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
try {
  process.loadEnvFile(join(ROOT, '.env')); // optional: holds the Unsplash key
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
const store = new Store(process.env.TABLO_DATA ?? join(ROOT, 'data.json'), fetch, Date.now, process.env.UNSPLASH_ACCESS_KEY?.trim());
// Hand-picked pictures with the designer's size, frame and wall advice. Links only; the one image file is public/hero.webp.
const PICKS = JSON.parse(readFileSync(join(ROOT, 'lib/picks.json'), 'utf8'));
store.picks = PICKS;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const VENDOR = {
  '/vendor/three/': join(ROOT, THREE_DIR),
  '/vendor/fonts/': join(ROOT, FONT_DIR),
};

const send = (res, status, body, headers = {}) => {
  const isJson = !Buffer.isBuffer(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(isJson ? JSON.stringify(body) : body);
};

async function readJson(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw fail('badRequest');
  let text = '';
  for await (const chunk of req) if ((text += chunk).length > 10_000) throw fail('badRequest');
  try {
    return JSON.parse(text);
  } catch {
    throw fail('badRequest');
  }
}

const state = () => ({ pins: store.data.pins, sources: store.data.sources, masters: store.data.masters.items, picks: Object.groupBy(PICKS, (p) => p.group), offline: store.offline });

const actions = {
  '/api/add': async ({ url }) => ({ added: await store.add(url) }),
  '/api/remove': ({ id }) => store.remove(String(id)),
  '/api/keep': ({ id }) => store.keep(id),
  '/api/used': ({ id }) => store.used(id),
  '/api/unfollow': ({ key }) => store.unfollow(key),
};

async function image(res, params) {
  const large = params.has('large');
  send(res, 200, await screenImage(imageCandidates(params.get('u'), large), large), { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=2592000' });
}

async function file(res, pathname) {
  let base = join(ROOT, 'public');
  let rel = pathname === '/' ? 'index.html' : pathname.slice(1);
  for (const [prefix, dir] of Object.entries(VENDOR)) if (pathname.startsWith(prefix)) [base, rel] = [dir, pathname.slice(prefix.length)];
  const path = join(base, rel);
  if (!path.startsWith(base + sep) || !TYPES[extname(path)]) throw fail('notFound');
  const body = await readFile(path).catch(() => { throw fail('notFound'); });
  send(res, 200, body, { 'Content-Type': TYPES[extname(path)], 'Cache-Control': 'no-cache' });
}

const server = createServer(async (req, res) => {
  try {
    // Refuse other host names so a web page cannot reach this server through DNS tricks.
    const names = ['localhost', '127.0.0.1', ...(SHARE ? lanAddresses() : [])];
    if (!names.some((name) => req.headers.host === `${name}:${PORT}`)) throw fail('badRequest');
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && !isOwner(req)) throw fail('readOnly');
    if (req.method === 'POST' && Object.hasOwn(actions, url.pathname)) {
      const result = await actions[url.pathname](await readJson(req));
      return send(res, 200, { ...result, ...state() });
    }
    if (req.method !== 'GET') throw fail('badRequest');
    if (url.pathname === '/api/state') {
      await store.refresh();
      return send(res, 200, { ...state(), guest: !isOwner(req) });
    }
    if (url.pathname === '/api/topic') return send(res, 200, { items: await store.topic(url.searchParams.get('tag')) });
    if (url.pathname === '/img') return await image(res, url.searchParams);
    await file(res, decodeURIComponent(url.pathname));
  } catch (e) {
    const status = { readOnly: 403, notFound: 404, offline: 502 }[e.code] ?? (['badLink', 'badImage', 'badRequest'].includes(e.code) ? 400 : 500);
    if (status === 500) console.error(e);
    if (!res.headersSent) send(res, status, { error: status === 500 ? 'unknown' : e.code });
    else res.end();
  }
});
server.listen(PORT, SHARE ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Tablo: http://localhost:${PORT} (Unsplash ${store.unsplashKey ? 'on' : 'off, no key in .env'})`);
  if (SHARE) for (const address of lanAddresses()) console.log(`Link for others on this network: http://${address}:${PORT}`);
});
