import sharp from 'sharp';
import { CLIENT, fail } from './sources.mjs';

const MAX_BYTES = 60_000_000;
const WIDTH = { small: 900, large: 2000 };

/** Fetches the first candidate that answers with a picture and returns it as a WebP that fits the screen. */
export async function screenImage(candidates, large, fetchImpl = fetch) {
  for (const url of candidates) {
    const res = await fetchImpl(url, { redirect: 'error', headers: { 'User-Agent': CLIENT, 'AIC-User-Agent': CLIENT }, signal: AbortSignal.timeout(20000) }).catch(() => null);
    const usable = res?.ok && /^image\/(jpeg|png|webp|gif|avif)/.test(res.headers.get('content-type') ?? '') && Number(res.headers.get('content-length') ?? 0) <= MAX_BYTES;
    if (!usable) {
      await res?.body?.cancel();
      continue;
    }
    try {
      const body = Buffer.from(await res.arrayBuffer());
      return await sharp(body).rotate().resize({ width: large ? WIDTH.large : WIDTH.small, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    } catch {
      // cut off or damaged: try the next address
    }
  }
  throw fail('offline');
}
