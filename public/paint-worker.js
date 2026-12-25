import { paint } from './paint.js';

self.onmessage = ({ data: { job, rgba, w, h, strength } }) => {
  const { color, height } = paint(rgba, w, h, strength);
  self.postMessage({ job, color, height }, [color.buffer, height.buffer]);
};
