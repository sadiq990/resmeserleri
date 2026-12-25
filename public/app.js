import { originalFile, printWidth } from './print.js';
import { lang, setLang, t, translatePage, words } from './i18n.js';

const $ = (id) => document.getElementById(id);
// The owner's topics with the words used for the matching Pinterest search.
const TOPICS = {
  main: null,
  home: null,
  empire: null,
  war: null,
  masters: null,
  'cinematic-landscape': 'Cinematic landscape photography',
  'european-village': 'Vintage European village',
  'italian-countryside': 'Italian countryside photography',
  'mediterranean-coast': 'Mediterranean coast',
  'mountain-landscape': 'Majestic mountain landscape',
  'old-streets': 'Old European streets',
  'dramatic-sunset': 'Dramatic sunset photography',
  'classical-architecture': 'Classical architecture photography',
  'fine-art': 'Fine art photography',
  'moody-nature': 'Moody nature photography',
};
const OPEN_LABEL = { pinterest: 'openPinterest', museum: 'openMuseum', commons: 'openCommons', wordpress: 'openCommons', unsplash: 'openUnsplash', wallhaven: 'openArt' };

let state = { pins: [], sources: [], masters: [], offline: false };
let topic = 'main';
const STYLES = ['all', 'medieval', 'epic', 'knights', 'classical', 'romantic', 'city', 'pastoral'];
let style = 'all'; // which kind of picture Main shows
let topicItems = { masters: [] };
let current = null;

// The owner's own picture, shown first. It is a file of this site, not a link.
const HERO = {
  id: 'hero', from: 'own', image: '/hero.webp', original: '/hero.webp', width: 1664, height: 945,
  title: { en: 'The knight and the castle town', az: 'Cəngavər və qala şəhəri' },
  advice: { width: 130, edge: 'gold', wall: '#f0e6d0', note: { en: 'A gold frame on a cream wall suits the warm light.', az: 'İsti işığa krem divarda qızıl çərçivə yaraşır.' } },
};
const PAGE = 24; // pictures hung at once
let limit = PAGE;
let shown = []; // the row of pictures the viewer steps through

// Unsplash photos must come from Unsplash's own addresses; the rest go through our image resizer.
export const imageUrl = (item, large = false) => item.from === 'own' ? item.image : item.from === 'unsplash' ? item.image.replace(/([?&]w=)\d+/, `$1${large ? 1920 : 1080}`) : `/img?u=${encodeURIComponent(item.original ?? item.image)}${large ? '&large' : ''}`;

async function api(path, body) {
  let res, data;
  try {
    res = await fetch(path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    data = await res.json();
  } catch {
    throw new Error('unknown');
  }
  if (!res.ok) throw new Error(data.error);
  return data;
}

let hush;
const say = (text) => {
  clearTimeout(hush);
  $('message').textContent = text;
  if (text) hush = setTimeout(() => ($('message').textContent = ''), 8000);
};

/** Lets the clicked picture grow into the viewer where the browser can do it. */
function morph(img, open) {
  if (!document.startViewTransition) return open();
  img.style.viewTransitionName = 'picture';
  document.startViewTransition(() => {
    img.style.viewTransitionName = '';
    open();
  });
}

function hang(container, items, all = items) {
  container.replaceChildren(...items.map((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hung';
    button.style.setProperty('--a', Math.min(2.6, Math.max(0.5, item.width / item.height)).toFixed(3));
    button.style.setProperty('--c', item.color);
    const img = new Image();
    img.loading = 'lazy';
    img.alt = words(item.title) || t('untitled');
    img.onerror = () => {
      button.classList.add('broken');
      button.textContent = words(item.title) || t('noImage');
    };
    img.src = imageUrl(item);
    button.append(img);
    button.onclick = () => {
      shown = all;
      morph(img, () => openViewer(item));
    };
    const work = document.createElement('div');
    work.className = 'work';
    work.style.setProperty('--a', button.style.getPropertyValue('--a'));
    work.append(button);
    // Only hand-picked pictures have a proper title; the others carry file names.
    if (typeof item.title === 'object') work.append(Object.assign(document.createElement('p'), { textContent: words(item.title) }));
    return work;
  }));
}

function renderMine() {
  hang($('mine'), state.pins);
  $('mine-empty').hidden = state.pins.length > 0;
  $('sources').replaceChildren(...state.sources.map((source) => {
    const li = document.createElement('li');
    const stop = document.createElement('button');
    li.append(source.name, stop);
    stop.type = 'button';
    stop.className = 'plain';
    stop.textContent = '×';
    stop.setAttribute('aria-label', t('stopFollowing', { name: source.name }));
    stop.onclick = () => change('/api/unfollow', { key: source.key });
    return li;
  }));
}

function renderTopics() {
  $('topics').replaceChildren(...Object.keys(TOPICS).map((key) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = t(key);
    button.setAttribute('aria-pressed', key === topic);
    button.onclick = () => showTopic(key);
    return button;
  }));
  $('styles').hidden = topic !== 'main';
  $('styles').replaceChildren(...STYLES.map((key) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: t(`style_${key}`) });
    button.setAttribute('aria-pressed', key === style);
    button.onclick = () => {
      style = key;
      showTopic('main');
      $('styles').querySelector('[aria-pressed=true]').focus();
    };
    return button;
  }));
  $('topic-note').textContent = t({ main: 'mainNote', home: 'homeNote', empire: 'empireNote', war: 'warNote' }[topic] ?? 'foundNote');
  const search = TOPICS[topic];
  $('found-search').hidden = !search;
  $('unsplash-search').hidden = !search;
  if (search) {
    $('unsplash-search').href = `https://unsplash.com/s/photos/${encodeURIComponent(search.toLowerCase().replaceAll(' ', '-'))}`;
    $('unsplash-search').textContent = t('searchUnsplash', { q: search });
    $('found-search').href = `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(search)}`;
    $('found-search').textContent = t('searchPinterest', { q: search });
  }
}

async function showTopic(key, keepLimit = false) {
  if (!keepLimit) limit = PAGE;
  topic = key;
  [...$('topics').children].forEach((b, i) => b.setAttribute('aria-pressed', Object.keys(TOPICS)[i] === key));
  const focused = $('topics').contains(document.activeElement);
  renderTopics();
  if (focused) $('topics').querySelector('[aria-pressed=true]').focus();
  for (const row of [$('topics'), $('styles')]) {
    const on = row.querySelector('[aria-pressed=true]');
    row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }
  const note = $('found-note');
  let problem = key === 'masters' && !state.masters.length ? 'offline' : null;
  if (!topicItems[key]) {
    $('found').replaceChildren();
    $('more').hidden = true;
    note.textContent = t('loading');
    note.hidden = false;
    try {
      topicItems[key] = (await api(`/api/topic?tag=${key}`)).items;
    } catch (e) {
      problem = e.message;
    }
    if (topic !== key) return; // another topic was chosen meanwhile
  }
  const items = topicItems[key] ?? [];
  const chosen = key === 'main' && style !== 'all' ? items.filter((item) => item.style === style) : items;
  hang($('found'), chosen.slice(0, limit), chosen);
  $('more').hidden = chosen.length <= limit;
  $('more').textContent = t('more', { n: chosen.length - limit });
  note.hidden = !problem;
  note.textContent = problem ? t(problem) : '';
}

async function change(path, body) {
  try {
    state = await api(path, body);
    renderMine();
    return state;
  } catch (e) {
    say(t(e.message));
    return null;
  }
}

function openViewer(item) {
  current = item;
  const onWall = state.pins.some((p) => p.id === item.id);
  $('viewer-title').textContent = words(item.title) || t('untitled');
  $('viewer-note').hidden = !item.advice;
  $('viewer-note').textContent = item.advice ? t('advice', { note: words(item.advice.note), width: item.advice.width }) : '';
  $('viewer-detail').textContent = item.detail ?? '';
  if (item.credit) {
    const link = (text, href) => Object.assign(document.createElement('a'), { textContent: text, href, target: '_blank', rel: 'noopener noreferrer', className: 'textlink' });
    $('viewer-detail').append(link(item.credit.name, item.credit.link), ' / ', link('Unsplash', 'https://unsplash.com/?utm_source=tablo&utm_medium=referral'));
  }
  $('viewer').style.setProperty('--tint', item.advice?.wall ?? '#2f5148');
  $('viewer-image').className = `frame-${item.advice?.edge ?? 'wrap'}`;
  // Reserves the right space before the picture arrives.
  $('viewer-image').width = 2000;
  $('viewer-image').height = Math.round((2000 * item.height) / item.width);
  $('viewer-image').src = imageUrl(item);
  $('viewer-previous').hidden = $('viewer-next').hidden = shown.length < 2;
  // The wall's copy shows at once; the HD one replaces it when it has arrived.
  const sharp = new Image();
  sharp.onload = () => { if (current === item) $('viewer-image').src = sharp.src; };
  sharp.src = imageUrl(item, true);
  $('viewer-image').alt = words(item.title) || t('untitled');
  // Visitors take Unsplash photos from Unsplash itself, so its download count and credit stay right.
  const original = state.guest && item.from === 'unsplash' ? null : originalFile(item);
  $('viewer-print').hidden = $('viewer-print-note').hidden = !original;
  if (original) {
    $('viewer-print').href = original;
    $('viewer-print-note').textContent = t('printNote', { w: item.width, h: item.height, cm: printWidth(item) });
  }
  $('viewer-link').hidden = !item.link;
  if (item.link) {
    $('viewer-link').href = item.link;
    $('viewer-link').textContent = t(OPEN_LABEL[item.from]);
  }
  $('viewer-keep').hidden = onWall || item.from === 'own';
  $('viewer-remove').hidden = !onWall;
  if (!$('viewer').open) $('viewer').showModal();
}

function step(by) {
  if (shown.length > 1) openViewer(shown.at((shown.indexOf(current) + by) % shown.length));
}

function setHeroLight(on) {
  document.querySelector('.hero-wall').classList.toggle('lit', on);
  $('hero-lamp').setAttribute('aria-pressed', on);
  $('hero-lamp').setAttribute('aria-label', t(on ? 'lightOff' : 'lightOn'));
}

$('add').onsubmit = async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button');
  button.disabled = true;
  say(t('adding'));
  const result = await change('/api/add', { url: $('link').value });
  button.disabled = false;
  if (!result) return;
  $('link').value = '';
  say(result.added ? t(result.added === 1 ? 'addedOne' : 'addedMany', { n: result.added }) : t('addedNone'));
};
$('viewer-close').onclick = () => $('viewer').close();
$('viewer-previous').onclick = () => step(-1);
$('viewer-next').onclick = () => step(1);
$('viewer').onkeydown = (e) => {
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
};
let touch = null;
$('viewer-stage').addEventListener('touchstart', (e) => { touch = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
$('viewer-stage').addEventListener('touchend', (e) => {
  if (!touch) return;
  const [dx, dy] = [e.changedTouches[0].clientX - touch.clientX, e.changedTouches[0].clientY - touch.clientY];
  if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
});
$('more').onclick = () => {
  const from = limit;
  limit += PAGE;
  showTopic(topic, true);
  $('found').children[from]?.querySelector('button').focus({ preventScroll: true });
};
$('hero-lamp').onclick = () => setHeroLight($('hero-lamp').getAttribute('aria-pressed') !== 'true');
$('hero-room').onclick = async () => {
  const { openStudio } = await import('./studio.js');
  openStudio(HERO, imageUrl(HERO), true);
};
$('hero-open').onclick = () => {
  shown = [HERO];
  morph($('hero-picture'), () => openViewer(HERO));
};
$('viewer-print').addEventListener('click', () => { if (current.from === 'unsplash' && !state.guest) api('/api/used', { id: current.id }).catch(() => {}); });
$('viewer-remove').onclick = async () => {
  if (await change('/api/remove', { id: current.id })) $('viewer').close();
};
$('viewer-keep').onclick = async () => {
  if (await change('/api/keep', { id: current.id })) {
    say(t('kept'));
    $('viewer').close();
  }
};
$('viewer-canvas').onclick = async () => {
  const { openStudio } = await import('./studio.js');
  $('viewer').close();
  openStudio(current, imageUrl(current, true));
  if (current.from === 'unsplash' && !state.guest) api('/api/used', { id: current.id }).catch(() => {});
};
$('lang').onclick = () => {
  setLang(lang === 'en' ? 'az' : 'en');
  say('');
  render();
};

function render() {
  $('lang').textContent = lang === 'en' ? 'Azərbaycanca' : 'English';
  renderMine();
  showTopic(topic, true);
  $('hero-label').textContent = $('hero-picture').alt = words(HERO.title);
  setHeroLight($('hero-lamp').getAttribute('aria-pressed') === 'true');
}

translatePage();
$('lang').textContent = lang === 'en' ? 'Azərbaycanca' : 'English';
$('found-note').textContent = t('loading');
$('found-note').hidden = false;
try {
  state = await api('/api/state');
  document.body.classList.toggle('guest', state.guest); // guests only look
  document.body.classList.toggle('no-wall', Boolean(state.guest) && !state.pins.length);
  Object.assign(topicItems, { masters: state.masters, ...state.picks, ...state.topics });
  if (state.offline) say(t('offlineNote'));
} catch (e) {
  say(t(e.message));
}
render();
$('hero-picture').decode().catch(() => {}).then(() => setTimeout(() => setHeroLight(true), 350));
