import sharp from 'sharp';
import { isPassword, mayEnter, passCookie } from '../lib/gate.mjs';
import { screenImage } from '../lib/image.mjs';
import { published, publishedImages } from '../lib/published.mjs';
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { request } from 'node:http';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { TAGS, fetchPhotoIds, imageCandidates, parseLink, pickForDay, resolveLink } from '../lib/sources.mjs';
import { Store } from '../lib/store.mjs';

const pin = (id) => ({ id, description: `Pin ${id}`, dominant_color: '#112233', images: { '564x': { width: 564, height: 400, url: `https://i.pinimg.com/564x/aa/${id}.jpg` } } });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const art = { data: [{ id: 7, title: 'Old', artist_title: 'Someone', date_display: '1850', image_id: 'abc', thumbnail: { width: 800, height: 600 } }], pagination: { total: 1 } };

function fakeFetch(boardPins) {
  return async (url) => {
    url = String(url);
    if (url.includes('api.artic.edu')) return json(art);
    if (url.includes('/boards/')) return json({ status: 'success', data: { board: { name: 'Art' }, pins: boardPins() } });
    if (url.includes('pin_ids=404')) return json({ data: [{ id: '404', error: 'not found' }] });
    if (url.includes('pin_ids=')) return json({ data: [pin(url.split('pin_ids=')[1])] });
    throw new Error('offline');
  };
}
const store = (fetchImpl, clock) => new Store(join(mkdtempSync(join(tmpdir(), 'tablo-')), 'data.json'), fetchImpl, clock);

test('parses pins, boards and profiles on any Pinterest domain', () => {
  assert.deepEqual(parseLink('https://www.pinterest.com/pin/123/'), { type: 'pin', id: '123' });
  assert.deepEqual(parseLink('az.pinterest.com/pin/some-title--123/?utm=1'), { type: 'pin', id: '123' });
  assert.deepEqual(parseLink('https://www.pinterest.co.uk/me/my-board/'), { type: 'board', user: 'me', board: 'my-board' });
  assert.deepEqual(parseLink('https://pinterest.com/me/'), { type: 'user', user: 'me' });
  assert.deepEqual(parseLink('https://pinterest.com/me/_saved/'), { type: 'user', user: 'me' });
});

test('rejects links that are not pins or boards', () => {
  for (const bad of ['', 'hello', 'https://evil.com/pin/1/', 'https://pinterest.com.evil.com/pin/1/', 'https://pinterest.com/search/pins/?q=a', 'https://www.pinterest.com/'])
    assert.throws(() => parseLink(bad), { code: 'badLink' }, bad);
});

test('short links resolve only to Pinterest', async () => {
  const to = (location) => async () => new Response(null, { status: 302, headers: { location } });
  assert.deepEqual(await resolveLink('https://pin.it/x', to('https://www.pinterest.com/pin/55/sent/?a=b')), { type: 'pin', id: '55' });
  await assert.rejects(resolveLink('https://pin.it/x', to('http://127.0.0.1/')), { code: 'badLink' });
});

test('image proxy accepts only known picture hosts', () => {
  assert.throws(() => imageCandidates('http://127.0.0.1/a.jpg'), { code: 'badImage' });
  assert.throws(() => imageCandidates('https://i.pinimg.com.evil.com/a.jpg'), { code: 'badImage' });
  assert.throws(() => imageCandidates('https://w.wallhaven.cc/other/a.jpg'), { code: 'badImage' });
  assert.equal(imageCandidates('https://i.pinimg.com/564x/a/b.jpg', true)[0], 'https://i.pinimg.com/originals/a/b.jpg');
  assert.deepEqual(imageCandidates('https://pd.w.org/2026/1/a.1-768x1024.jpg', true), ['https://pd.w.org/2026/1/a.1.jpg', 'https://pd.w.org/2026/1/a.1-768x1024.jpg']);
  assert.equal(imageCandidates('https://i.pinimg.com/564x/a/b.jpg').at(-1), 'https://i.pinimg.com/564x/a/b.jpg');
});

test('adding a pin twice keeps one; missing pin saves nothing', async () => {
  const s = store(fakeFetch(() => []));
  await s.add('https://pinterest.com/pin/1/');
  await s.add('https://pinterest.com/pin/1/');
  assert.equal(s.data.pins.length, 1);
  await assert.rejects(s.add('https://pinterest.com/pin/404/'), { code: 'notFound' });
  assert.equal(s.data.pins.length, 1);
});

test('board refresh adds new pins and never brings back a removed one', async () => {
  let pins = [pin('1'), pin('2')];
  let now = Date.parse('2026-12-25T10:00:00');
  const s = store(fakeFetch(() => pins), () => now);
  await s.add('https://pinterest.com/me/art/');
  s.remove('pin-2');
  pins = [pin('3'), pin('1'), pin('2')];
  now += 2 * 3600e3;
  await s.refresh();
  assert.deepEqual(s.data.pins.map((p) => p.id).sort(), ['pin-1', 'pin-3']);
  s.unfollow(s.data.sources[0].key);
  assert.equal(s.data.pins.length, 0);
});

test('pasting a removed pin again restores it', async () => {
  const s = store(fakeFetch(() => []));
  await s.add('https://pinterest.com/pin/1/');
  s.remove('pin-1');
  await s.add('https://pinterest.com/pin/1/');
  assert.equal(s.data.pins.length, 1);
});

test('going offline keeps the saved wall and paintings', async () => {
  let online = true;
  let now = Date.parse('2026-12-25T10:00:00');
  const good = fakeFetch(() => [pin('1')]);
  const s = store((u, o) => (online ? good(u, o) : Promise.reject(new Error('offline'))), () => now);
  await s.add('https://pinterest.com/me/art/');
  await s.refresh();
  online = false;
  now += 48 * 3600e3;
  await s.refresh();
  assert.equal(s.data.pins.length, 1);
  assert.equal(s.data.masters.items.length, 1);
  assert.equal(s.offline, true);
});

test('a kept old master stays on the wall and survives a restart', async () => {
  const s = store(fakeFetch(() => []));
  await s.refresh();
  s.keep('art-7');
  s.keep('art-7');
  assert.equal(new Store(s.file, null).data.pins.filter((p) => p.id === 'art-7').length, 1);
});

const wpPhoto = (id, text = `Foggy forest ${id}`) => ({ id, link: `https://wordpress.org/photos/photo/${id}/`, content: { rendered: `<p>${text}</p>` }, _embedded: { author: [{ name: 'Cy' }], 'wp:featuredmedia': [{ source_url: `https://pd.w.org/2026/1/${id}.jpg`, media_details: { width: 2000, height: 1500, sizes: { large: { source_url: `https://pd.w.org/2026/1/${id}-1024x768.jpg` } } } }] } });
const unsplashPhoto = (id) => ({ id, width: 3000, height: 2000, color: '#112233', alt_description: 'fog', urls: { regular: `https://images.unsplash.com/${id}?ixid=1&w=1080` }, links: { html: `https://unsplash.com/photos/${id}`, download_location: `https://api.unsplash.com/photos/${id}/download?ixid=1` }, user: { name: 'Di', links: { html: 'https://unsplash.com/@di' } } });

function photoWorld(up, seen = []) {
  return async (url, options) => {
    seen.push([String(url), options?.headers]);
    const { host, searchParams: q } = new URL(url);
    if (!up.has(host)) throw new Error('offline');
    if (host === 'wordpress.org') return json([...Array.from({ length: 30 }, (_, i) => wpPhoto(i + 1)), wpPhoto(99, 'A cat in a foggy forest')]);
    if (host === 'api.unsplash.com') return json({ results: Array.from({ length: 12 }, (_, i) => unsplashPhoto(`p${q.get('page')}-${i}`)) });
    if (q.get('list')) return json({ query: { categorymembers: Array.from({ length: 40 }, (_, i) => ({ pageid: i + 1, title: `File:${i}.jpg` })) } });
    return json({ query: { pages: q.get('pageids').split('|').map((id) => ({ pageid: Number(id), title: `File:Photo_${id}.jpg`, imageinfo: [{ width: 1500, height: 1000, thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/b/960px-c.jpg?x=1', descriptionurl: 'https://commons.wikimedia.org/wiki/x', extmetadata: { Artist: { value: '<a href="x">Ann &amp; Bo</a>' }, LicenseShortName: { value: 'CC BY 4.0' } } }] })) } });
  };
}
const topicStore = (fetchImpl, clock, key) => new Store(join(mkdtempSync(join(tmpdir(), 'tablo-')), 'data.json'), fetchImpl, clock, key);

test('a topic mixes libraries, changes daily and keeps old photos offline', async () => {
  const up = new Set(['wordpress.org', 'commons.wikimedia.org']);
  let now = Date.parse('2026-12-25T10:00:00');
  const s = topicStore(photoWorld(up), () => now);
  const first = await s.topic('moody-nature');
  assert.equal(first.length, 16);
  assert.deepEqual(first.slice(0, 2).map((i) => i.from), ['wordpress', 'commons']);
  assert.equal(first[1].detail, 'Ann & Bo, CC BY 4.0');
  assert.ok(!first[1].image.includes('?'));
  assert.ok(!first.some((i) => /cat/.test(i.title)));
  now += 24 * 3600e3;
  const second = await s.topic('moody-nature');
  assert.equal(second.filter((b) => first.some((a) => a.id === b.id)).length, 0);
  up.clear();
  now += 24 * 3600e3;
  // The saved WordPress list still gives new photos; Commons needs the network.
  const third = await s.topic('moody-nature');
  assert.equal(third.length, 8);
  assert.ok(third.every((i) => i.from === 'wordpress'));
  s.keep(third[0].id);
  assert.equal(s.data.pins.length, 1);
  await assert.rejects(s.topic('nope'), { code: 'notFound' });
  await assert.rejects(s.topic('fine-art'), { code: 'offline' });
});

test('one silent library does not empty the topic and is asked again later', async () => {
  const up = new Set(['wordpress.org']);
  let now = Date.parse('2026-12-25T10:00:00');
  const s = topicStore(photoWorld(up), () => now);
  assert.equal((await s.topic('moody-nature')).length, 8);
  up.add('commons.wikimedia.org');
  assert.equal((await s.topic('moody-nature')).length, 8);
  now += 11 * 60e3;
  assert.equal((await s.topic('moody-nature')).length, 16);
});

test('Unsplash joins once a key exists, credits the author and is told about use', async () => {
  const seen = [];
  const up = new Set(['wordpress.org', 'commons.wikimedia.org', 'api.unsplash.com']);
  const s = topicStore(photoWorld(up, seen), Date.now, '');
  await s.topic('moody-nature');
  assert.ok(!seen.some(([url]) => url.includes('unsplash')));
  s.unsplashKey = 'test-key';
  const [photo] = await s.topic('moody-nature');
  assert.equal(photo.from, 'unsplash');
  assert.deepEqual(photo.credit, { name: 'Di', link: 'https://unsplash.com/@di?utm_source=tablo&utm_medium=referral' });
  assert.match(photo.image, /^https:\/\/images\.unsplash\.com\/.*ixid=1/);
  s.keep(photo.id);
  const [url, headers] = seen.at(-1);
  assert.equal(url, photo.used);
  assert.equal(headers.Authorization, 'Client-ID test-key');
  assert.ok(!JSON.stringify(s.data).includes('test-key'));
});

test('all ten topics exist and small lists never repeat a photo', () => {
  assert.equal(Object.keys(TAGS).length, 10);
  assert.equal(new Set(pickForDay([5, 6, 7], 20000)).size, 3);
});

test('waits and asks again when Commons says slow down', async () => {
  let calls = 0;
  const ids = await fetchPhotoIds('dramatic-sunset', async () => (++calls === 1
    ? new Response('', { status: 429, headers: { 'retry-after': '1' } })
    : json({ query: { categorymembers: [{ pageid: 9, title: 'File:a.JPG' }] } })));
  assert.deepEqual([calls, ids], [2, [9]]);
});

test('designer picks are landscape links with complete advice', () => {
  const picks = JSON.parse(readFileSync(new URL('../lib/picks.json', import.meta.url), 'utf8'));
  assert.equal(new Set(picks.map((p) => p.id)).size, picks.length);
  for (const p of picks) {
    assert.ok(p.width / p.height >= 1.15 && p.width >= (['main', 'war'].includes(p.group) ? 3840 : 1920), p.title.en);
    assert.ok(['main', 'home', 'empire', 'war'].includes(p.group) && p.link.startsWith('https://'));
    if (p.from === 'unsplash') assert.ok(p.image.startsWith('https://images.unsplash.com/') && p.credit.name && p.used);
    else for (const url of [p.image, p.original ?? p.image]) assert.doesNotThrow(() => imageCandidates(url, true));
    assert.ok(['wrap', 'white', 'black', 'wood', 'gold', 'silver'].includes(p.advice.edge));
    if (p.group === 'main') assert.ok(['medieval', 'epic', 'knights', 'classical', 'romantic', 'city', 'pastoral'].includes(p.style));
    for (const text of [p.title, p.advice.note]) assert.ok(text.en && text.az);
  }
});

const lan = Object.values(networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal)?.address;
test('sharing lets the network look but not change anything', { skip: !lan && 'no network' }, async (t) => {
  const run = async (port, ...args) => {
    const child = spawn(process.execPath, [new URL('../server.mjs', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), ...args], { env: { ...process.env, PORT: port, TABLO_DATA: join(mkdtempSync(join(tmpdir(), 'tablo-')), 'data.json') } });
    t.after(() => child.kill());
    await new Promise((resolve) => child.stdout.once('data', resolve));
  };
  const ask = (host, port, { method = 'GET', name = host, path = '/' } = {}) => new Promise((resolve) => {
    const req = request({ host, port, path, method, headers: { Host: `${name}:${port}`, 'Content-Type': 'application/json' } }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on('error', (e) => resolve(e.code));
    req.end(method === 'POST' ? '{"id":"none"}' : undefined);
  });
  await Promise.all([run(5311, '--share'), run(5312)]);
  assert.equal(await ask(lan, 5311), 200);
  assert.equal(await ask(lan, 5311, { method: 'POST', path: '/api/remove' }), 403);
  assert.equal(await ask('127.0.0.1', 5311, { method: 'POST', path: '/api/remove' }), 200);
  assert.equal(await ask(lan, 5311, { name: 'evil.example' }), 400);
  assert.equal(await ask(lan, 5312), 'ECONNREFUSED');
});

test('the hosted site shows no private data and leaves artists’ work out unless a password is set', () => {
  const open = published('');
  const closed = published('secret');
  assert.deepEqual([open.pins, open.sources, open.guest], [[], [], true]);
  assert.ok(!JSON.stringify(open).includes('wallhaven'));
  assert.ok(closed.picks.main.length > open.picks.main.length && open.picks.main.length >= 30);
  assert.ok(publishedImages('secret').has(closed.picks.main.find((p) => p.original).original));
  assert.ok(!publishedImages('').has('https://i.pinimg.com/736x/a/b.jpg'));
});

test('the hosted image function refuses pictures that are not on the site', async () => {
  const { default: handler } = await import('../api/img.mjs');
  let status;
  const res = { writeHead: (code) => ((status = code), res), end: () => res };
  await handler({ method: 'GET', url: `/api/img?u=${encodeURIComponent('https://upload.wikimedia.org/wikipedia/commons/x.jpg')}` }, res);
  assert.equal(status, 404);
});

test('only the right password gives a cookie that opens the site', async () => {
  const cookie = passCookie('gizli söz').split(';')[0];
  assert.ok(mayEnter(null, undefined) && mayEnter(`a=b; ${cookie}`, 'gizli söz'));
  for (const bad of [null, '', 'tablo-visitor=', 'tablo-visitor=x', cookie]) assert.ok(!mayEnter(bad, 'new password'));
  assert.ok(isPassword('right', 'right') && !isPassword('wrong', 'right') && !isPassword(undefined, 'right') && !isPassword('', ''));
});

test('before signing in only the sign-in page and what it shows are open', async (t) => {
  process.env.SITE_PASSWORD = 'test only';
  t.after(() => delete process.env.SITE_PASSWORD);
  const { default: gate } = await import('../middleware.js');
  const { default: login } = await import('../api/login.mjs');
  const ask = (path, cookie = '') => gate(new Request(`https://x.test${path}`, { headers: { cookie } }));
  const passed = (res) => res.headers.get('x-middleware-next') === '1';
  for (const path of ['/state.json', '/api/state', '/app.js', '/img?u=x', '/vendor/fonts/../../state.json', '/vendor/three/build/three.module.js']) assert.equal(ask(path).status, 401, path);
  const page = await ask('/?wrong').text();
  assert.ok(page.includes('role="alert"') && !(await ask('/').text()).includes('role="alert"'));
  for (const path of [...page.matchAll(/(?:url\(|src=")(\/[^)"]+)/g)].map((m) => m[1])) assert.ok(passed(ask(path)), path);
  const send = async (body) => {
    let answer;
    const res = { writeHead: (status, headers) => ((answer = headers), res), end: () => res };
    await login({ method: 'POST', body }, res);
    return answer;
  };
  assert.deepEqual([(await send({ password: 'no' })).Location, (await send({ password: 'no' }))['Set-Cookie']], ['/?wrong', undefined]);
  const good = await send('password=test+only');
  assert.equal(good.Location, '/');
  assert.ok(passed(ask('/state.json', good['Set-Cookie'].split(';')[0])));
});

test('screen pictures are resized and a dead address falls through to the next', async () => {
  const big = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#345' } }).jpeg().toBuffer();
  const from = async (url) => (url === 'a' ? new Response('no', { status: 404 }) : new Response(big, { headers: { 'content-type': 'image/jpeg' } }));
  assert.equal((await sharp(await screenImage(['a', 'b'], false, from)).metadata()).width, 900);
  assert.equal((await sharp(await screenImage(['b'], true, from)).metadata()).width, 2000);
  await assert.rejects(screenImage(['a'], false, from), { code: 'offline' });
});

test('the opening picture is a real file of the size the page states', async () => {
  const { width, height, format } = await (await import('sharp')).default('public/hero.webp').metadata();
  const [page, app] = ['index.html', 'app.js'].map((name) => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8'));
  assert.equal(format, 'webp');
  assert.ok(page.includes(`src="/hero.webp" width="${width}" height="${height}"`));
  assert.ok(app.includes(`width: ${width}, height: ${height}`));
});
