import { defaultSize, resize } from './geometry.js';
import { t } from './i18n.js';
import { WALLS, createScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const MAX_SIDE = 1400;

let scene = null;
let worker = null;
let job = 0;
let source = null; // { rgba, w, h }
let size = null;
let onWall = false;
let lit = false;

const status = (text) => ($('stage-status').textContent = text);
const aspect = () => source.w / source.h;

function showSize() {
  $('width').value = size.width;
  $('height').value = size.height;
}

function repaint() {
  if (!source) return;
  status(t('painting'));
  worker.postMessage({ job: ++job, rgba: source.rgba, w: source.w, h: source.h, strength: $('strength').value / 100 });
}

function setWall(on) {
  onWall = on;
  $('walls').hidden = $('sconces-row').hidden = !on;
  $('show').textContent = t(on ? 'showCanvas' : 'showWall');
  scene.setView(on ? 'room' : 'close');
}

function setLight(on) {
  lit = on;
  $('light').setAttribute('aria-pressed', on);
  $('light').textContent = t(on ? 'lightOff' : 'lightOn');
  scene.setLight(on);
}

/** Applies the designer's size, frame and wall colour, or plain defaults. */
function furnish(item) {
  const { edge = 'wrap', width, wall = WALLS[0] } = item.advice ?? {};
  size = width ? resize(size, 'width', width, aspect()) : size;
  const pick = (name, value) => {
    const input = [...$('controls').elements[name]].find((el) => el.value === value);
    if (input) input.checked = true;
  };
  pick('edge', edge);
  pick('wall', wall);
  scene.setEdge(edge);
  scene.setWallColor(wall);
}

function setup() {
  scene.onLamp(() => setLight(!lit));
  $('light').onclick = () => setLight(!lit);
  worker = new Worker('./paint-worker.js', { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.job !== job) return; // a newer setting is on its way
    scene.setPicture(data.color, data.height, source.w, source.h);
    status('');
  };
  $('walls').append(...WALLS.map((color, i) => {
    const label = document.createElement('label');
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'wall', value: color, checked: i === 0 });
    input.setAttribute('aria-label', `${t('wallColor')} ${i + 1}`);
    const swatch = document.createElement('i');
    swatch.style.background = color;
    label.append(input, swatch);
    return label;
  }));
  for (const axis of ['width', 'height']) {
    $(axis).onchange = () => {
      if (source) {
        size = resize(size, axis, $(axis).valueAsNumber, $('keep-shape').checked ? aspect() : null);
        scene.setSize(size);
        showSize();
      }
    };
  }
  $('keep-shape').onchange = () => {
    if (!source || !$('keep-shape').checked) return;
    size = resize(size, 'width', size.width, aspect());
    scene.setSize(size);
    showSize();
  };
  $('strength').onchange = repaint;
  $('controls').onchange = (e) => {
    if (e.target.name === 'edge') scene.setEdge(e.target.value);
    if (e.target.id === 'sconces') scene.setSconces(e.target.checked);
    if (e.target.name === 'wall') scene.setWallColor(e.target.value);
  };
  $('controls').onsubmit = (e) => e.preventDefault();
  $('show').onclick = () => setWall(!onWall);
  $('studio-close').onclick = () => $('studio').close();
  $('studio').onclose = () => {
    job++;
    source = null;
    scene.stop();
  };
}

export async function openStudio(item, url, room = false) {
  $('studio').showModal();
  if (!scene) {
    try {
      scene = createScene($('stage'));
    } catch (e) {
      console.error(e);
      $('studio-close').onclick = () => $('studio').close();
      status(t('no3d'));
      return;
    }
    setup();
  }
  const opened = ++job;
  source = null;
  scene.clear();
  scene.start();
  setWall(room);
  setLight(room);
  status(t('painting'));
  const image = new Image();
  image.crossOrigin = 'anonymous'; // needed to read the pixels of Unsplash photos
  image.src = url;
  try {
    await image.decode();
  } catch {
    if (job === opened) status(t('noImage'));
    return;
  }
  if (job !== opened) return;
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const w = Math.max(1, Math.round(image.naturalWidth * scale));
  const h = Math.max(1, Math.round(image.naturalHeight * scale));
  const flat = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = flat.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; // transparent PNGs get a white ground
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(image, 0, 0, w, h);
  source = { rgba: ctx.getImageData(0, 0, w, h).data, w, h };
  $('keep-shape').checked = true;
  $('strength').value = 0; // every picture starts as a plain print; the visitor adds paint
  size = defaultSize(w / h);
  furnish(item);
  showSize();
  scene.setSize(size);
  repaint();
}
