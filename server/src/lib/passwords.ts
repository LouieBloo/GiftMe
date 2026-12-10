import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt) as (
  password: string, salt: string, keylen: number, options: crypto.ScryptOptions
) => Promise<Buffer>;
const pbkdf2 = promisify(crypto.pbkdf2);

export interface StoredPassword {
  hash?: string;
  salt?: string;
  algo?: string;
}

// OWASP recommended scrypt parameters (N=2^15, r=8, p=3)
const SCRYPT = { N: 2 ** 15, r: 8, p: 3, maxmem: 128 * 1024 * 1024 };
const KEY_LENGTH = 64;

/** Hashes a password with a fresh random salt using scrypt. */
export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, KEY_LENGTH, SCRYPT)).toString('hex');
  return { hash, salt, algo: 'scrypt' };
}

/** Verifies a password against a stored hash. Supports the legacy PBKDF2-1000 hashes (algo undefined). */
export async function verifyPassword(password: unknown, { hash, salt, algo }: StoredPassword) {
  if (typeof password !== 'string' || !hash || !salt) return false;
  const derived = algo === 'scrypt'
    ? await scrypt(password, salt, KEY_LENGTH, SCRYPT)
    : await pbkdf2(password, salt, 1000, KEY_LENGTH, 'sha512');
  const expected = Buffer.from(hash, 'hex');
  return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
}

/** Burns roughly the cost of a real check so unknown emails aren't distinguishable by timing. */
export async function dummyVerify(password: unknown) {
  await scrypt(String(password), 'dummy-salt-0000000', KEY_LENGTH, SCRYPT);
}

export const generateResetToken = () => crypto.randomBytes(24).toString('hex');

export const hashResetToken = (token: unknown) => crypto.createHash('sha256').update(String(token)).digest('hex');
