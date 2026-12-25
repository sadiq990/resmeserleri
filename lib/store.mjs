import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fetchUnsplash, fetchWordpress, reportUnsplashUse } from './freephotos.mjs';
import { PHOTOS_PER_DAY, TAGS, fail, fetchMasters, fetchPhotoIds, fetchPhotos, fetchPin, fetchSource, pickForDay, resolveLink } from './sources.mjs';

const HOUR = 3600e3;
const PHOTO_LIST_DAYS = 30;
const RETRY = HOUR / 6;
const EMPTY = { pins: [], sources: [], hidden: [], masters: { day: null, items: [] }, topics: {} };

function dayNumber(ms) {
  const d = new Date(ms);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
}

/** The saved wall. All state lives in one JSON file. */
export class Store {
  constructor(file, fetchImpl = fetch, clock = Date.now, unsplashKey = '') {
    this.unsplashKey = unsplashKey;
    this.file = file;
    this.fetch = fetchImpl;
    this.clock = clock;
    this.offline = false;
    this.picks = [];
    let saved = {};
    try {
      saved = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      // A damaged file must stop the start, not be silently replaced by an empty wall.
      if (e.code !== 'ENOENT') throw new Error(`Cannot read ${file}: ${e.message}`);
    }
    this.data = { ...structuredClone(EMPTY), ...saved };
  }

  save() {
    writeFileSync(`${this.file}.tmp`, JSON.stringify(this.data, null, 1));
    renameSync(`${this.file}.tmp`, this.file);
  }

  /** Puts unseen, not removed items at the front of the wall. Returns how many were new. */
  merge(items, source) {
    const known = new Set([...this.data.pins.map((p) => p.id), ...this.data.hidden]);
    const fresh = items.filter((i) => !known.has(i.id) && known.add(i.id)).map((i) => ({ ...i, source }));
    this.data.pins.unshift(...fresh);
    return fresh.length;
  }

  async add(raw) {
    const link = await resolveLink(raw, this.fetch).catch((e) => { throw e.code === 'badLink' ? e : fail('offline'); });
    let added;
    if (link.type === 'pin') {
      const item = await fetchPin(link.id, this.fetch);
      this.data.hidden = this.data.hidden.filter((id) => id !== item.id);
      added = this.merge([item]);
    } else {
      const { name, items } = await fetchSource(link, this.fetch);
      const key = [link.type, link.user, link.board].filter(Boolean).join('/').toLowerCase();
      if (!this.data.sources.some((s) => s.key === key)) this.data.sources.push({ ...link, key, name, checked: this.clock() });
      added = this.merge(items, key);
    }
    this.save();
    return added;
  }

  remove(id) {
    this.data.pins = this.data.pins.filter((p) => p.id !== id);
    if (!this.data.hidden.includes(id)) this.data.hidden.push(id);
    this.save();
  }

  unfollow(key) {
    this.data.sources = this.data.sources.filter((s) => s.key !== key);
    this.data.pins = this.data.pins.filter((p) => p.source !== key);
    this.save();
  }

  find(id) {
    return [...this.data.pins, ...this.picks, ...[this.data.masters, ...Object.values(this.data.topics)].flatMap((g) => g.items)].find((i) => i.id === id);
  }

  /** Called when a picture goes on canvas or on the wall. */
  used(id) {
    return reportUnsplashUse(this.find(id), this.unsplashKey, this.fetch);
  }

  keep(id) {
    const item = this.find(id);
    if (!item) throw fail('notFound');
    this.used(id);
    this.data.hidden = this.data.hidden.filter((h) => h !== id);
    this.merge([item]);
    this.save();
  }

  /** Today's photos for one topic, mixed from every library. A library that fails is skipped and retried later. */
  async topic(tag) {
    if (!Object.hasOwn(TAGS, tag)) throw fail('notFound');
    const now = this.clock();
    const today = dayNumber(now);
    const saved = this.data.topics[tag];
    const withUnsplash = Boolean(this.unsplashKey);
    if (saved?.day === today && saved.withUnsplash === withUnsplash && now < (saved.retryAt ?? Infinity)) return saved.items;

    const lists = { ...saved?.lists };
    const listed = async (name, load, spare) => {
      if (!lists[name] || today - lists[name].day >= PHOTO_LIST_DAYS) lists[name] = { day: today, all: await load() };
      return pickForDay(lists[name].all.map((_, i) => i), today, spare).map((i) => lists[name].all[i]);
    };
    const jobs = [
      listed('wordpress', () => fetchWordpress(tag, this.fetch)),
      listed('commons', () => fetchPhotoIds(tag, this.fetch), PHOTOS_PER_DAY * 2).then((ids) => fetchPhotos(ids, this.fetch)).then((photos) => photos.slice(0, PHOTOS_PER_DAY)),
    ];
    if (withUnsplash) jobs.unshift(fetchUnsplash(tag, today, this.unsplashKey, this.fetch));
    const results = await Promise.allSettled(jobs);
    const groups = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    // Take one from each library in turn, so no library fills the top alone.
    const items = Array.from({ length: Math.max(0, ...groups.map((g) => g.length)) }, (_, i) => groups.map((g) => g[i])).flat().filter(Boolean);
    if (!items.length) {
      if (saved) return saved.items;
      throw fail('offline');
    }
    const partial = groups.length < results.length;
    if (partial && saved?.day === today && saved.items.length >= items.length) return saved.items;
    this.data.topics[tag] = { day: today, withUnsplash, ...(partial && { retryAt: now + RETRY }), lists, items };
    this.save();
    return items;
  }

  /** Daily paintings and hourly boards. Failures keep what is already saved. */
  refresh() {
    return (this.running ??= this.#refresh().finally(() => (this.running = null)));
  }

  async #refresh() {
    const now = this.clock();
    const today = dayNumber(now);
    const jobs = [];
    if (this.data.masters.day !== today)
      jobs.push(fetchMasters(today, this.fetch).then((items) => { if (items.length) this.data.masters = { day: today, items }; }));
    for (const source of this.data.sources.filter((s) => now - s.checked >= HOUR))
      jobs.push(fetchSource(source, this.fetch).then(({ items }) => {
        if (!this.data.sources.includes(source)) return; // unfollowed meanwhile
        this.merge(items, source.key);
        source.checked = now;
      }));
    if (!jobs.length) return;
    const results = await Promise.allSettled(jobs);
    this.offline = results.some((r) => r.status === 'rejected');
    this.save();
  }
}
