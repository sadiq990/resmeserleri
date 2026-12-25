// Reads public Pinterest feeds, the Art Institute of Chicago's open collection
// and the curated photo categories of Wikimedia Commons.
export const CLIENT = 'tablo-local-gallery';
const HEADERS = { 'User-Agent': CLIENT, 'AIC-User-Agent': CLIENT };
const WIDGETS = 'https://widgets.pinterest.com/v3/pidgets';
const RESERVED = new Set(['search', 'ideas', 'today', 'settings', 'login', 'business', 'categories', 'about', '_', 'pin-builder']);
export const MASTERS_PER_DAY = 12;
const MASTERS_ASKED = 60; // many are upright, so ask for more and keep the landscape ones
export const PHOTOS_PER_DAY = 8;

// The owner's ten topics, each backed by categories that Commons editors picked for quality.
// `title` keeps only the matching photos of a broader category.
export const TAGS = {
  'cinematic-landscape': ['Featured pictures of landscapes'],
  'european-village': ['Quality images of Monschau', 'Quality images of Riquewihr', 'Quality images of Dinkelsbühl', 'Featured pictures of Colmar'],
  'italian-countryside': ['Featured pictures of landscapes in Italy', 'Quality images of landscapes in Italy'],
  'mediterranean-coast': ['Quality images of coasts of Italy'],
  'mountain-landscape': ['Featured pictures of mountains'],
  'old-streets': [{ name: 'Quality images of Bruges', title: /stra+t/i }],
  'dramatic-sunset': ['Featured pictures of sunsets'],
  'classical-architecture': ['Featured pictures of palaces', 'Featured pictures of temples'],
  'fine-art': ['Featured pictures of reflections', 'Featured pictures of stairs'],
  'moody-nature': ['Featured pictures of fog', 'Featured pictures of forests'],
};

export function fail(code) {
  return Object.assign(new Error(code), { code });
}

const isPinterest = (host) => /^([a-z0-9-]+\.)?pinterest\.([a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host);

function toUrl(raw) {
  const text = String(raw ?? '').trim();
  try {
    return new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    throw fail('badLink');
  }
}

export function parseLink(raw) {
  const url = toUrl(raw);
  if (!isPinterest(url.hostname)) throw fail('badLink');
  let parts;
  try {
    parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    throw fail('badLink');
  }
  const [first, second] = parts;
  if (first === 'pin') {
    const id = /(?:^|--)(\d+)$/.exec(second ?? '')?.[1];
    if (!id) throw fail('badLink');
    return { type: 'pin', id };
  }
  if (!first || RESERVED.has(first)) throw fail('badLink');
  if (!second || second.startsWith('_') || second === 'pins') return { type: 'user', user: first };
  return { type: 'board', user: first, board: second };
}

/** Like parseLink, but follows pin.it short links. Every hop must stay on Pinterest. */
export async function resolveLink(raw, fetchImpl = fetch) {
  let url = toUrl(raw);
  for (let hop = 0; hop < 5; hop++) {
    const short = url.hostname === 'pin.it' || (isPinterest(url.hostname) && url.pathname.startsWith('/url_shortener/'));
    if (!short) return parseLink(url.href);
    const res = await fetchImpl(url, { redirect: 'manual', headers: HEADERS, signal: AbortSignal.timeout(15000) });
    const next = res.headers.get('location');
    if (!next) throw fail('badLink');
    url = new URL(next, url);
  }
  throw fail('badLink');
}

export async function getJson(url, fetchImpl, options = {}) {
  let res;
  try {
    res = await fetchImpl(url, { ...options, headers: { ...HEADERS, ...options.headers }, signal: AbortSignal.timeout(15000) });
  } catch {
    throw fail('offline');
  }
  if (res.status === 429) throw Object.assign(fail('offline'), { retryAfter: Number(res.headers.get('retry-after')) || 5 });
  if (res.status === 404) throw fail('notFound');
  if (!res.ok) throw fail('offline');
  try {
    return await res.json();
  } catch {
    throw fail('offline');
  }
}

function toItem(pin) {
  const image = pin?.images?.['564x'] ?? pin?.images?.['236x'];
  if (!image) return null;
  return {
    id: `pin-${pin.id}`,
    title: String(pin.description ?? '').trim().slice(0, 200),
    image: image.url,
    width: image.width,
    height: image.height,
    color: pin.dominant_color ?? '#888888',
    link: `https://www.pinterest.com/pin/${pin.id}/`,
    from: 'pinterest',
  };
}

export async function fetchPin(id, fetchImpl) {
  const body = await getJson(`${WIDGETS}/pins/info/?pin_ids=${id}`, fetchImpl);
  const item = toItem(body.data?.[0]);
  if (!item) throw fail('notFound');
  return item;
}

export async function fetchSource({ type, user, board }, fetchImpl) {
  const path = type === 'board' ? `boards/${encodeURIComponent(user)}/${encodeURIComponent(board)}` : `users/${encodeURIComponent(user)}`;
  const body = await getJson(`${WIDGETS}/${path}/pins/`, fetchImpl);
  if (body.status !== 'success' || !body.data?.pins) throw fail('notFound');
  return { name: body.data.board?.name ?? body.data.user?.full_name ?? board ?? user, items: body.data.pins.map(toItem).filter(Boolean) };
}

/** Famous public-domain paintings made before 1910; `day` moves the window so each day shows others. */
export async function fetchMasters(day, fetchImpl) {
  const query = (page) => ({
    query: { bool: { filter: [
      { term: { is_public_domain: true } },
      { term: { is_boosted: true } },
      { term: { artwork_type_id: 1 } },
      { range: { date_end: { lte: 1910 } } },
      { exists: { field: 'image_id' } },
    ] } },
    fields: ['id', 'title', 'artist_title', 'date_display', 'image_id', 'thumbnail'],
    limit: MASTERS_ASKED,
    page,
  });
  const ask = (page) => getJson('https://api.artic.edu/api/v1/artworks/search', fetchImpl, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query(page)),
  });
  let body = await ask(1);
  const pages = Math.ceil(body.pagination.total / MASTERS_ASKED) || 1;
  const page = (day % pages) + 1;
  if (page > 1) body = await ask(page);
  return body.data.filter((a) => a.thumbnail && isLandscape(a.thumbnail.width, a.thumbnail.height)).slice(0, MASTERS_PER_DAY).map((a) => ({
    id: `art-${a.id}`,
    title: a.title,
    detail: [a.artist_title, a.date_display].filter(Boolean).join(', '),
    image: `https://www.artic.edu/iiif/2/${a.image_id}/full/843,/0/default.jpg`,
    width: a.thumbnail.width,
    height: a.thumbnail.height,
    color: '#6b5f4a',
    link: `https://www.artic.edu/artworks/${a.id}`,
    from: 'museum',
  }));
}

// Commons allows few anonymous requests a minute: ask one at a time and wait as long as it says.
let queue = Promise.resolve();
function commons(params, fetchImpl) {
  const url = `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, ...params })}`;
  const ask = async (tries = 3) => {
    try {
      return await getJson(url, fetchImpl);
    } catch (e) {
      if (!e.retryAfter || e.retryAfter > 60 || tries === 1) throw e;
      await new Promise((done) => setTimeout(done, e.retryAfter * 1000 + 500));
      return ask(tries - 1);
    }
  };
  const result = queue.then(() => ask());
  queue = result.catch(() => {});
  return result;
}

/** Page ids of every photo in a topic. Changes rarely, so callers keep it for weeks. */
export async function fetchPhotoIds(tag, fetchImpl) {
  const ids = new Set();
  for (const entry of TAGS[tag]) {
    const { name: category, title = /./ } = typeof entry === 'string' ? { name: entry } : entry;
    const body = await commons({ list: 'categorymembers', cmtitle: `Category:${category}`, cmtype: 'file', cmlimit: 500 }, fetchImpl);
    if (!body.query) throw fail('offline');
    for (const m of body.query.categorymembers) if (/\.jpe?g$/i.test(m.title) && title.test(m.title)) ids.add(m.pageid);
  }
  return [...ids];
}

/** Different photos each day: a fixed shuffle, then a window that moves with the day. */
export function pickForDay(ids, day, count = PHOTOS_PER_DAY) {
  const mix = (n) => Math.imul(n ^ (n >>> 15), 0x9e3779b1) >>> 0;
  const order = [...ids].sort((a, b) => mix(a) - mix(b) || a - b);
  const n = Math.min(count, order.length);
  return Array.from({ length: n }, (_, i) => order[(day * count + i) % order.length]);
}

/** Found pictures are landscape only, but not so long that they become strips. */
export const isLandscape = (w, h) => w / h >= 1.15 && w / h <= 2.4;

export const plainText = (html) => String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&#821[67];/g, '’').replace(/&#?\w+;/g, ' ').replace(/\s+/g, ' ').trim();

export async function fetchPhotos(ids, fetchImpl) {
  const body = await commons({ pageids: ids.join('|'), prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName' }, fetchImpl);
  if (!body.query) throw fail('offline');
  return body.query.pages.flatMap((page) => {
    const info = page.imageinfo?.[0];
    if (!info?.thumburl || !isLandscape(info.width, info.height)) return [];
    const meta = info.extmetadata ?? {};
    return [{
      id: `photo-${page.pageid}`,
      title: page.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' '),
      detail: [plainText(meta.Artist?.value).slice(0, 80), plainText(meta.LicenseShortName?.value)].filter(Boolean).join(', '),
      image: info.thumburl.split('?')[0],
      width: info.width,
      height: info.height,
      color: '#5d6b63',
      link: info.descriptionurl,
      from: 'commons',
    }];
  });
}

/** Allowed URLs to try for one picture, best first. */
export function imageCandidates(raw, large = false) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw fail('badImage');
  }
  if (url.protocol !== 'https:' || url.port) throw fail('badImage');
  if (url.hostname === 'i.pinimg.com') {
    const sizes = large ? ['originals', '736x'] : ['736x'];
    return [...new Set([...sizes.map((s) => `https://i.pinimg.com${url.pathname.replace(/^\/[^/]+/, `/${s}`)}`), url.href])];
  }
  if (url.hostname === 'www.artic.edu' && url.pathname.startsWith('/iiif/2/'))
    return large ? [url.href.replace('/full/843,/', '/full/1686,/'), url.href] : [url.href];
  if ((url.hostname === 'th.wallhaven.cc' && url.pathname.startsWith('/orig/')) || (url.hostname === 'w.wallhaven.cc' && url.pathname.startsWith('/full/'))) return [url.href];
  if (url.hostname === 'pd.w.org') return large ? [...new Set([url.href.replace(/-\d+x\d+(\.\w+)$/, '$1'), url.href])] : [url.href];
  if (['thumb.wikimedia.org', 'upload.wikimedia.org'].includes(url.hostname) && url.pathname.startsWith('/wikipedia/commons/')) {
    const plain = url.origin + url.pathname;
    return large ? [...new Set([plain.replace('/960px-', '/1920px-'), plain])] : [plain];
  }
  throw fail('badImage');
}
