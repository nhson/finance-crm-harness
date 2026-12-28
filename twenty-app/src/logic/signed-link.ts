// Links to a file that a browser opens without the sign-in (spike S20): signed, for one file, and
// good for a minute.
import { createHmac, timingSafeEqual } from 'node:crypto';

const LIFETIME_MS = 60_000;
// The label keeps these signatures apart from any other use of the same secret.
const signature = (secret: string, what: string, expires: string) => createHmac('sha256', secret).update(`signed-link\n${what}\n${expires}`).digest('hex');

export function signLink(secret: string, what: string, now = Date.now()): { expires: string; signature: string } {
  const expires = String(now + LIFETIME_MS);
  return { expires, signature: signature(secret, what, expires) };
}

export function linkIsGood(secret: string | undefined, what: string, expires: unknown, given: unknown, now = Date.now()): boolean {
  if (!secret || typeof expires !== 'string' || typeof given !== 'string' || !/^\d+$/.test(expires) || Number(expires) < now) return false;
  const good = Buffer.from(signature(secret, what, expires));
  const got = Buffer.from(given);
  return got.length === good.length && timingSafeEqual(got, good);
}
