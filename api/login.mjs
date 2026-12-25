import { isPassword, passCookie } from '../lib/gate.mjs';

const MAX_LENGTH = 2000;

async function sentPassword(req) {
  if (req.body !== undefined) return typeof req.body === 'object' ? req.body?.password : new URLSearchParams(req.body).get('password');
  let text = '';
  for await (const chunk of req) if ((text += chunk).length > MAX_LENGTH) return null;
  return new URLSearchParams(text).get('password');
}

export default async function handler(req, res) {
  const password = process.env.SITE_PASSWORD;
  const right = req.method === 'POST' && isPassword(await sentPassword(req), password);
  if (req.method === 'POST' && !right) await new Promise((done) => setTimeout(done, 1000)); // slows down guessing
  res.writeHead(303, { Location: right || req.method !== 'POST' ? '/' : '/?wrong', 'Cache-Control': 'no-store', ...(right && { 'Set-Cookie': passCookie(password) }) }).end();
}
