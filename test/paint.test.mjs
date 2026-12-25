import assert from 'node:assert/strict';
import test from 'node:test';
import { blockUv, cover, defaultSize, resize } from '../public/geometry.js';
import { PROFILES, moulding } from '../public/moulding.js';
import { originalFile, printWidth } from '../public/print.js';
import { kuwahara, paint } from '../public/paint.js';

function picture(w, h, at) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set([...at(x, y), 255], (y * w + x) * 4);
  return px;
}

test('paint filter keeps a sharp border and calms noise', () => {
  const src = picture(40, 20, (x, y) => { const v = (x < 20 ? 40 : 200) + ((x * 7 + y * 13) % 11) * 2; return [v, v, v]; });
  const out = kuwahara(src, 40, 20, 3);
  const at = (x, y) => out[(y * 40 + x) * 4];
  assert.ok(at(20, 10) - at(19, 10) > 120);
  assert.ok(Math.abs(at(8, 10) - at(9, 10)) <= 4);
});

test('strength 0 leaves the colours alone; strength 1 changes them and adds relief', () => {
  const src = picture(60, 30, (x, y) => [x * 4, y * 8, (x * y) % 256]);
  assert.deepEqual(paint(src, 60, 30, 0).color, src);
  const thick = paint(src, 60, 30, 1);
  assert.notDeepEqual(thick.color, src);
  assert.ok(new Set(thick.height).size > 20);
});

test('flat pictures and tiny pictures do not break', () => {
  for (const [w, h] of [[1, 1], [3, 200], [50, 50]]) {
    const out = paint(picture(w, h, () => [90, 90, 90]), w, h, 1);
    assert.equal(out.color.length, w * h * 4);
    assert.ok(out.color[0] > 60);
  }
});

test('sizes follow the picture and stay within limits', () => {
  assert.deepEqual(defaultSize(1.5), { width: 90, height: 60 });
  assert.deepEqual(defaultSize(0.5), { width: 45, height: 90 });
  assert.deepEqual(resize({ width: 90, height: 60 }, 'width', 120, 1.5), { width: 120, height: 80 });
  assert.deepEqual(resize({ width: 90, height: 60 }, 'width', 120, null), { width: 120, height: 60 });
  assert.deepEqual(resize({ width: 90, height: 60 }, 'width', 300, 1), { width: 200, height: 200 });
  assert.deepEqual(resize({ width: 90, height: 60 }, 'width', NaN, 1.5), { width: 90, height: 60 });
});

test('a canvas with other proportions crops instead of stretching', () => {
  assert.deepEqual(cover(2, 1), { u: 0.5, v: 1 });
  assert.deepEqual(cover(1, 2), { u: 1, v: 0.5 });
});

test('wrapped sides continue from the matching front edge', () => {
  const size = { w: 1, h: 1, d: 0.04 };
  const full = { u: 1, v: 1 };
  assert.deepEqual(blockUv([0.5, 0, 0.02], [1, 0], size, full), [1, 0.5]);
  assert.ok(Math.abs(blockUv([0.5, 0, -0.02], [1, 0], size, full)[0] - 0.96) < 1e-9);
  assert.deepEqual(blockUv([-0.5, 0, 0.02], [-1, 0], size, full), [0, 0.5]);
  assert.deepEqual(blockUv([0, 0.5, 0.02], [0, 1], size, full), [0.5, 1]);
});

test('frames close at the corners, face outward and cover the canvas edge', () => {
  for (const profile of Object.values(PROFILES)) {
    const { position: p, normal: n, index } = moulding(1, 0.6, profile);
    const point = (i) => p.slice(i * 3, i * 3 + 3).map((v) => +v.toFixed(6)).join();
    const per = profile.length * 2;
    for (let side = 0; side < 4; side++) for (let i = 0; i < profile.length; i++)
      assert.equal(point(side * per + i * 2 + 1), point(((side + 1) % 4) * per + i * 2));
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = index.slice(i, i + 3).map((k) => p.slice(k * 3, k * 3 + 3));
      const [u, v] = [b, c].map((q) => q.map((x, k) => x - a[k]));
      const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      assert.ok(face.reduce((sum, x, k) => sum + x * n[index[i] * 3 + k], 0) >= -1e-9);
    }
    assert.ok(profile[0][0] < 0);
  }
});

test('print links lead to the original file', () => {
  const image = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/A_%28b%29.jpeg/960px-A_%28b%29.jpeg';
  assert.equal(originalFile({ from: 'commons', image }), 'https://upload.wikimedia.org/wikipedia/commons/4/48/A_%28b%29.jpeg');
  assert.equal(originalFile({ from: 'unsplash', image: 'https://images.unsplash.com/photo-1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=abc&q=80&w=1080' }), 'https://images.unsplash.com/photo-1?fm=jpg&ixid=abc&q=95');
  assert.equal(originalFile({ from: 'pinterest', image: 'https://i.pinimg.com/a.jpg' }), null);
  assert.equal(printWidth({ width: 3840 }), 65);
});
