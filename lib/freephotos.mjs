// Free photo libraries for the topics: WordPress Photos (CC0, no key) and Unsplash (free key).
import { fail, getJson, isLandscape, plainText } from './sources.mjs';

const EUROPE = /\b(europe\w*|ital(y|ian)|france|french|german\w*|spain|spanish|portug\w+|porto|gree(ce|k)|austria\w*|switzerland|swiss|croatia\w*|sloven\w+|slovak\w+|czech\w*|prague|poland|polish|hungar\w+|romania\w*|bulgaria\w*|serbia\w*|montenegro|malta|belgi\w+|netherlands|dutch|england|english|scotland|ireland|wales|norw\w+|swed\w+|denmark|estonia\w*|latvia\w*|lithuania\w*|venice|rome|florence|paris|madrid|barcelona|lisbon|vienna|sicily|tuscany|asolo)\b/i;
// Subjects nobody hangs as a landscape or architecture print.
export const UNWANTED = /\b(cats?|dogs?|kitten|birds?|heron|bulbul|butterfly|insect|monkey|cattle|cows?|horse|person|people|man|men|woman|women|farmer|boy|girl|child\w*|couple|crowd|cars?|bus|(moto|mototaxi|motor)\w*|vehicle|truck|aircraft|airplane|signs?|signage|food|mug|bouquet|flag|graffiti|christmas|selfie|tourists?|pedestrians?|train|phone|bicycles?|scooter|dam|skyscraper|modern|(power|utility|electric)\w* (lines?|poles?|wires?)|cell tower|construction|scaffolding|restroom|swing|geese|goose|\w*gulls?|dessert|bistro|constructed|street ?lights?|flowers?|high-rise|festival|lamp|door)\b/i;

/** Per topic: [search words, what the description must mention]. */
const WORDPRESS = {
  'cinematic-landscape': [['scenic landscape'], ['valley landscape']],
  'european-village': [['village', EUROPE], ['medieval', EUROPE], ['old houses', EUROPE], ['small town', EUROPE], ['alpine village']],
  'italian-countryside': [['Italy', /countryside|hills?\b|fields?\b|vineyard|landscape|tuscany|rural|lake|valley|village|mountain/i]],
  'mediterranean-coast': [['coast', /mediterranean|adriatic|aegean|italy|italian|spain|spanish|gree(ce|k)|croatia|malta|cyprus|sicily|montenegro/i], ['mediterranean', /sea|coast|beach|harbou?r/i]],
  'mountain-landscape': [['mountain landscape'], ['snow-capped peaks']],
  'old-streets': [['narrow street', EUROPE], ['cobblestone', /street|alley|lane/i], ['old town street', EUROPE]],
  'dramatic-sunset': [['dramatic sunset'], ['sunset clouds']],
  'classical-architecture': [['columns', /palace|fa[cç]ade|cathedral|church|temple|classical/i], ['palace', EUROPE], ['basilica', EUROPE]],
  'fine-art': [['black and white photo', /black[- ]and[- ]white (photo|image|view|shot|picture|scene|landscape)|monochrom/i], ['silhouette', /tree|mountain|hill/i]],
  'moody-nature': [['fog', /forest|lake|tree|mountain|hill|river/i], ['misty', /forest|lake|tree|mountain|hill|river/i]],
};

export async function fetchWordpress(tag, fetchImpl) {
  const found = new Map();
  for (const [search, wanted = /./] of WORDPRESS[tag]) {
    const query = new URLSearchParams({ search, per_page: 100, _embed: 'wp:featuredmedia,author', _fields: 'id,link,content,_links,_embedded' });
    const photos = await getJson(`https://wordpress.org/photos/wp-json/wp/v2/photos?${query}`, fetchImpl);
    if (!Array.isArray(photos)) throw fail('offline');
    for (const photo of photos) {
      const text = plainText(photo.content?.rendered);
      const media = photo._embedded?.['wp:featuredmedia']?.[0];
      const size = media?.media_details;
      if (!wanted.test(text) || UNWANTED.test(text) || !size?.width || !size?.height || !isLandscape(size.width, size.height)) continue;
      const author = photo._embedded.author?.[0];
      found.set(photo.id, {
        id: `wp-${photo.id}`,
        title: text.slice(0, 160),
        detail: [author?.name, 'WordPress Photos, CC0'].filter(Boolean).join(', '),
        image: size.sizes?.large?.source_url ?? media.source_url,
        width: size.width,
        height: size.height,
        color: '#5d6b63',
        link: photo.link,
        from: 'wordpress',
      });
    }
  }
  return [...found.values()];
}

const UNSPLASH = {
  'cinematic-landscape': 'cinematic landscape',
  'european-village': 'vintage european village',
  'italian-countryside': 'italian countryside',
  'mediterranean-coast': 'mediterranean coast',
  'mountain-landscape': 'majestic mountain landscape',
  'old-streets': 'old european streets',
  'dramatic-sunset': 'dramatic sunset',
  'classical-architecture': 'classical architecture',
  'fine-art': 'fine art photography',
  'moody-nature': 'moody nature',
};
const REFERRAL = 'utm_source=tablo&utm_medium=referral';
const unsplashHeaders = (key) => ({ headers: { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' } });

/** One page of 12 a day, walking through the first ten pages of the search. */
export async function fetchUnsplash(tag, day, key, fetchImpl) {
  const ask = (page) => getJson(`https://api.unsplash.com/search/photos?${new URLSearchParams({ query: UNSPLASH[tag], page, per_page: 12, content_filter: 'high', orientation: 'landscape' })}`, fetchImpl, unsplashHeaders(key));
  const body = await ask((day % 10) + 1);
  if (!Array.isArray(body.results)) throw fail('offline');
  return body.results.filter((p) => isLandscape(p.width, p.height)).map((p) => ({
    id: `unsplash-${p.id}`,
    title: String(p.description || p.alt_description || '').slice(0, 160),
    credit: { name: p.user.name, link: `${p.user.links.html}?${REFERRAL}` },
    // Unsplash requires its own image addresses, so the page loads these directly.
    image: p.urls.regular,
    width: p.width,
    height: p.height,
    color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#5d6b63',
    link: `${p.links.html}?${REFERRAL}`,
    used: p.links.download_location,
    from: 'unsplash',
  }));
}

/** Unsplash asks to be told when a photo is put to use. Never blocks the user. */
export async function reportUnsplashUse(item, key, fetchImpl) {
  if (!key || !item?.used?.startsWith('https://api.unsplash.com/')) return;
  await getJson(item.used, fetchImpl, unsplashHeaders(key)).catch(() => {});
}
