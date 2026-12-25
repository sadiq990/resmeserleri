// Copies today's topic pictures from the local wall into lib/topics.json for the hosted site.
import { readFileSync, writeFileSync } from 'node:fs';

const { topics, masters } = JSON.parse(readFileSync(new URL('data.json', import.meta.url), 'utf8'));
const items = { ...Object.fromEntries(Object.entries(topics).map(([tag, { items }]) => [tag, items])), masters: masters.items };
writeFileSync(new URL('lib/topics.json', import.meta.url), JSON.stringify(items, null, 1));
console.log(Object.entries(items).map(([tag, list]) => `${tag} ${list.length}`).join(', '));
