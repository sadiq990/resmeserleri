// Turns a photo into something that reads as oil paint.
// 1) Kuwahara filter: flattens detail into patches with crisp borders.
// 2) Bristle strokes: noise smeared along the direction of the shapes.
// Returns the painted colours and a height map that the light can catch.

function luminance(rgba, n) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  return out;
}

export function kuwahara(rgba, w, h, r) {
  const W = w + 1;
  const sums = [0, 1, 2, 3, 4].map(() => new Float64Array(W * (h + 1)));
  const lum = luminance(rgba, w * h);
  for (let y = 0; y < h; y++) {
    const row = [0, 0, 0, 0, 0];
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      row[0] += rgba[i * 4];
      row[1] += rgba[i * 4 + 1];
      row[2] += rgba[i * 4 + 2];
      row[3] += lum[i];
      row[4] += lum[i] * lum[i];
      const at = (y + 1) * W + x + 1;
      for (let c = 0; c < 5; c++) sums[c][at] = sums[c][at - W] + row[c];
    }
  }
  const out = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = Infinity;
      let a = 0, b = 0, c = 0, d = 0, area = 1;
      for (let q = 0; q < 4; q++) {
        const x0 = q & 1 ? x : Math.max(0, x - r);
        const x1 = (q & 1 ? Math.min(w - 1, x + r) : x) + 1;
        const y0 = q & 2 ? y : Math.max(0, y - r);
        const y1 = (q & 2 ? Math.min(h - 1, y + r) : y) + 1;
        const A = y0 * W + x0, B = y0 * W + x1, C = y1 * W + x0, D = y1 * W + x1;
        const n = (x1 - x0) * (y1 - y0);
        const mean = (sums[3][D] - sums[3][B] - sums[3][C] + sums[3][A]) / n;
        const variance = (sums[4][D] - sums[4][B] - sums[4][C] + sums[4][A]) / n - mean * mean;
        if (variance < best) [best, a, b, c, d, area] = [variance, A, B, C, D, n];
      }
      const o = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) out[o + k] = (sums[k][d] - sums[k][b] - sums[k][c] + sums[k][a]) / area;
      out[o + 3] = 255;
    }
  }
  return out;
}

/** Box blur, in place, via a scratch buffer. */
function blur(src, w, h, r) {
  const tmp = new Float32Array(src.length);
  const pass = (from, to, lines, length, step, stride) => {
    for (let l = 0; l < lines; l++) {
      const o = l * stride;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += from[o + Math.min(length - 1, Math.max(0, i)) * step];
      for (let i = 0; i < length; i++) {
        to[o + i * step] = sum / (2 * r + 1);
        sum += from[o + Math.min(length - 1, i + r + 1) * step] - from[o + Math.max(0, i - r) * step];
      }
    }
  };
  pass(src, tmp, h, w, 1, w);
  pass(tmp, src, w, h, w, 1);
}

/** Bristle marks in -1..1 that follow the edges of the picture. */
export function strokes(lum, w, h, length) {
  const n = w * h;
  const xx = new Float32Array(n), yy = new Float32Array(n), xy = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const gx = lum[i + 1] - lum[i - 1], gy = lum[i + w] - lum[i - w];
    xx[i] = gx * gx; yy[i] = gy * gy; xy[i] = gx * gy;
  }
  const r = Math.max(2, Math.round(Math.max(w, h) / 90));
  for (const m of [xx, yy, xy]) { blur(m, w, h, r); blur(m, w, h, r); }
  const noise = new Float32Array(n);
  let seed = 1;
  for (let i = 0; i < n; i++) noise[i] = ((seed = Math.imul(seed, 48271) % 2147483647) / 2147483647);
  blur(noise, w, h, 1);
  const out = new Float32Array(n);
  let sum = 0, square = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    // Along the shape; flat areas fall back to a gentle diagonal.
    const angle = 0.5 * Math.atan2(2 * xy[i] + 1.5, xx[i] - yy[i]) + Math.PI / 2;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    let v = 0;
    for (let s = -length; s <= length; s++) {
      const px = Math.min(w - 1, Math.max(0, Math.round(x + dx * s)));
      const py = Math.min(h - 1, Math.max(0, Math.round(y + dy * s)));
      v += noise[py * w + px];
    }
    out[i] = v;
    sum += v;
    square += v * v;
  }
  const mean = sum / n;
  const spread = 2.5 * Math.sqrt(Math.max(1e-9, square / n - mean * mean));
  for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, (out[i] - mean) / spread));
  return out;
}

/** strength 0 = plain print on canvas, 1 = thick paint. */
export function paint(rgba, w, h, strength) {
  const long = Math.max(w, h);
  const color = strength > 0 ? kuwahara(rgba, w, h, Math.max(1, Math.round((long / 190) * strength))) : Uint8ClampedArray.from(rgba);
  const height = new Uint8ClampedArray(w * h * 4);
  const marks = strength > 0 ? strokes(luminance(color, w * h), w, h, Math.max(3, Math.round(long / 90))) : null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const mark = marks ? marks[i] * strength : 0;
    for (let k = 0; k < 3; k++) color[i * 4 + k] *= 1 + mark * 0.09;
    // Linen threads show through where the paint is thin.
    const weave = ((x >> 1) + (y >> 1)) & 1 ? 9 : -9;
    height[i * 4] = height[i * 4 + 1] = height[i * 4 + 2] = 128 + mark * 95 + weave * (1 - 0.6 * strength);
    height[i * 4 + 3] = 255;
    color[i * 4 + 3] = 255;
  }
  return { color, height };
}
