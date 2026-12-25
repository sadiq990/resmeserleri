// Hosted counterpart of the local `/img`: only serves pictures that are part of the site.
import { screenImage } from '../lib/image.mjs';
import { publishedImages } from '../lib/published.mjs';
import { imageCandidates } from '../lib/sources.mjs';

const allowed = publishedImages(process.env.SITE_PASSWORD);

export default async function handler(req, res) {
  const params = new URL(req.url, 'http://localhost').searchParams;
  const address = params.get('u');
  if (req.method !== 'GET' || !allowed.has(address)) return res.writeHead(404).end();
  try {
    const large = params.has('large');
    const body = await screenImage(imageCandidates(address, large), large);
    res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=2592000, s-maxage=31536000' }).end(body);
  } catch {
    res.writeHead(502, { 'Cache-Control': 'no-store' }).end();
  }
}
