// Builds the hosted site into dist/. Vercel runs this; `npm run build` does the same here.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { published } from './lib/published.mjs';
import { FONT_DIR, THREE_DIR } from './lib/vendor.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'dist');
rmSync(OUT, { recursive: true, force: true });
cpSync(join(ROOT, 'public'), OUT, { recursive: true });
cpSync(join(ROOT, FONT_DIR), join(OUT, 'vendor/fonts'), { recursive: true, filter: (path) => !/\.\w+$/.test(path) || /latin(-ext)?-wdth-normal\.woff2$/.test(path) });

// Copy only the parts of three.js that the studio really loads.
const copied = new Set();
function copyModule(path) {
  if (copied.has(path)) return;
  copied.add(path);
  const code = readFileSync(join(ROOT, THREE_DIR, path), 'utf8');
  mkdirSync(join(OUT, 'vendor/three', dirname(path)), { recursive: true });
  writeFileSync(join(OUT, 'vendor/three', path), code);
  for (const [, next] of code.matchAll(/from\s*['"](\.[^'"]+)['"]/g)) copyModule(posix.join(posix.dirname(path), next));
}
copyModule('build/three.module.js');
for (const [, addon] of readFileSync(join(ROOT, 'public/scene.js'), 'utf8').matchAll(/from 'three\/addons\/([^']+)'/g)) copyModule(`examples/jsm/${addon}`);

const state = published(process.env.SITE_PASSWORD);
writeFileSync(join(OUT, 'state.json'), JSON.stringify(state));
if (existsSync(join(OUT, 'data.json')) || existsSync(join(OUT, '.env'))) throw new Error('Private files must not be published');
console.log(`dist/ ready: ${Object.values(state.picks).flat().length} picks, password ${process.env.SITE_PASSWORD ? 'on' : 'off'}`);
