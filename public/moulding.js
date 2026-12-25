// Picture-frame moulding: a profile swept around the canvas with mitred corners.
// Profile points are [distance outward from the canvas edge, height off the wall], in metres.
export const PROFILES = {
  gold: [[-0.004, 0.040], [0.001, 0.044], [0.006, 0.043], [0.010, 0.039], [0.016, 0.040], [0.025, 0.045], [0.034, 0.055], [0.042, 0.060], [0.050, 0.059], [0.056, 0.052], [0.060, 0.038], [0.061, 0.0]],
  silver: [[-0.004, 0.040], [0.001, 0.043], [0.005, 0.041], [0.012, 0.042], [0.026, 0.047], [0.033, 0.050], [0.038, 0.049], [0.041, 0.043], [0.042, 0.0]],
};

/** Larger pictures get proportionally heavier frames. */
export const frameScale = (w, h) => Math.min(1.45, Math.max(0.75, Math.max(w, h) / 1.1));
export const frameWidth = (edge, w, h) => (PROFILES[edge] ? PROFILES[edge].at(-1)[0] * frameScale(w, h) : edge === 'wood' ? 0.024 : 0);

/** Plain arrays for a BufferGeometry. `repeat` is the length of one ornament in metres. */
export function moulding(w, h, profile, scale = 1, repeat = 0.05) {
  const position = [], normal = [], uv = [], index = [];
  const points = profile.map(([x, z]) => [x > 0 ? x * scale : x, z]);
  for (const [ox, oy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const [ax, ay] = [oy, -ox]; // along the side; along x outward = towards the viewer
    const base = position.length / 3;
    const halfOut = ox ? w / 2 : h / 2;
    const halfAlong = ox ? h / 2 : w / 2;
    points.forEach(([x, z], i) => {
      const [px, pz] = points[Math.max(0, i - 1)];
      const [nx, nz] = points[Math.min(points.length - 1, i + 1)];
      const length = Math.hypot(nx - px, nz - pz) || 1;
      const out = -(nz - pz) / length;
      const up = (nx - px) / length;
      for (const end of [-1, 1]) {
        const along = end * (halfAlong + x);
        position.push(ox * (halfOut + x) + ax * along, oy * (halfOut + x) + ay * along, z);
        normal.push(ox * out, oy * out, up);
        uv.push(along / repeat, i / (points.length - 1));
      }
      if (i) {
        const [a, b, c, d] = [base + 2 * i - 2, base + 2 * i - 1, base + 2 * i, base + 2 * i + 1];
        index.push(a, b, d, a, d, c);
      }
    });
  }
  return { position, normal, uv, index };
}
