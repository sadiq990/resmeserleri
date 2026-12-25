// Pure helpers for the canvas block. Sizes are in metres unless a name says cm.
export const LIMITS = { width: [10, 300], height: [10, 200] };

export function clampSize(cm, axis) {
  const [min, max] = LIMITS[axis];
  return Number.isFinite(cm) ? Math.min(max, Math.max(min, Math.round(cm))) : null;
}

/** A starting size in cm: 90 on the long side, same proportions as the picture. */
export function defaultSize(aspect, long = 90) {
  const [w, h] = aspect >= 1 ? [long, long / aspect] : [long * aspect, long];
  return { width: clampSize(w, 'width'), height: clampSize(h, 'height') };
}

/** Changes one side; with `aspect` the other follows, staying inside the limits. */
export function resize(size, axis, cm, aspect) {
  const value = clampSize(cm, axis);
  if (value === null) return size;
  if (!aspect) return { ...size, [axis]: value };
  let width = axis === 'width' ? value : value * aspect;
  const fit = Math.min(1, LIMITS.width[1] / width, LIMITS.height[1] / (width / aspect));
  width *= fit;
  return { width: clampSize(width, 'width'), height: clampSize(width / aspect, 'height') };
}

/** Part of the picture that fills the canvas without stretching (centred crop), in 0..1. */
export function cover(imageAspect, canvasAspect) {
  return imageAspect > canvasAspect ? { u: canvasAspect / imageAspect, v: 1 } : { u: 1, v: imageAspect / canvasAspect };
}

/** Texture position of a point on the block; the sides mirror the strip next to them. */
export function blockUv([x, y, z], [nx, ny], { w, h, d }, crop) {
  const back = d / 2 - z;
  let u = x / w + 0.5;
  let v = y / h + 0.5;
  if (nx > 0.5) u = 1 - back / w;
  if (nx < -0.5) u = back / w;
  if (ny > 0.5) v = 1 - back / h;
  if (ny < -0.5) v = back / h;
  return [0.5 + (u - 0.5) * crop.u, 0.5 + (v - 0.5) * crop.v];
}
