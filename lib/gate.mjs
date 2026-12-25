import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (text) => createHash('sha256').update(text).digest();

/** Checks a Basic authorization header. Any user name works; only the password counts. */
export function mayEnter(header, password) {
  if (!password) return true;
  const [, encoded] = /^Basic (\S+)$/i.exec(header ?? '') ?? [];
  if (!encoded) return false;
  const given = Buffer.from(encoded, 'base64').toString('utf8');
  return timingSafeEqual(digest(given.slice(given.indexOf(':') + 1)), digest(password));
}
