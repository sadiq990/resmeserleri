import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'tablo-visitor';
const DAYS = 90;
const digest = (text) => createHash('sha256').update(text).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));
// Derived from the password, so a new password signs everyone out.
const pass = (password) => createHmac('sha256', password).update(COOKIE).digest('hex');

export const isPassword = (given, password) => Boolean(password) && same(String(given ?? ''), password);
export const passCookie = (password) => `${COOKIE}=${pass(password)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;

/** Lets everyone in when no password is set; otherwise asks for the cookie given at sign-in. */
export function mayEnter(cookies, password) {
  if (!password) return true;
  const given = (cookies ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  return Boolean(given) && same(given.slice(COOKIE.length + 1), pass(password));
}
