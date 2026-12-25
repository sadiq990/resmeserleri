// What visitors of the hosted site may see. No keys, no personal wall.
import { readFileSync } from 'node:fs';

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));

/** Artists' work from Wallhaven is included only when the site sits behind a password. */
export function published(password) {
  const picks = read('./picks.json').filter((p) => password || p.from !== 'wallhaven');
  const { masters, ...topics } = read('./topics.json');
  return { pins: [], sources: [], offline: false, guest: true, masters, picks: Object.groupBy(picks, (p) => p.group), topics };
}

/** Every picture address the hosted image function may fetch. */
export function publishedImages(password) {
  const { masters, picks, topics } = published(password);
  return new Set([masters, ...Object.values(picks), ...Object.values(topics)].flat().map((i) => i.original ?? i.image));
}
