import { describe, it, expect, afterEach, vi } from 'vitest';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { models, oid } from './helpers.js';

const { User, List, Item } = models;

afterEach(() => vi.restoreAllMocks());

describe('User model', () => {
  it('hashes (scrypt) and validates passwords', async () => {
    const u = new User();
    await u.setPassword('correct horse');
    expect(u.pwAlgo).toBe('scrypt');
    expect(u.pwSalt).toHaveLength(32);
    expect(u.pwHash).toMatch(/^[0-9a-f]{128}$/);
    expect(await u.validPassword('correct horse')).toBe(true);
    expect(await u.validPassword('wrong')).toBe(false);
    expect(u.passwordNeedsUpgrade()).toBe(false);
  });

  it('still accepts legacy PBKDF2 hashes and flags them for upgrade', async () => {
    const salt = 'abcdef0123456789abcdef0123456789';
    const hash = crypto.pbkdf2Sync('oldpass1', salt, 1000, 64, 'sha512').toString('hex');
    const u = new User({ pwSalt: salt, pwHash: hash });
    expect(await u.validPassword('oldpass1')).toBe(true);
    expect(await u.validPassword('nope')).toBe(false);
    expect(u.passwordNeedsUpgrade()).toBe(true);
  });

  it('rejects when no password hash is stored or the input is not a string', async () => {
    expect(await new User().validPassword('x')).toBe(false);
    const u = new User();
    await u.setPassword('abcdefgh');
    expect(await u.validPassword({ $ne: 1 })).toBe(false);
  });

  it('uses a fresh salt each time', async () => {
    const a = new User(); await a.setPassword('same');
    const b = new User(); await b.setPassword('same');
    expect(a.pwSalt).not.toBe(b.pwSalt);
    expect(a.pwHash).not.toBe(b.pwHash);
  });

  it('issues a JWT carrying id/email/name that expires in ~7 days', () => {
    const u = new User({ name: 'bob', email: 'bob@x.com' });
    const payload = jwt.verify(u.generateJwt(), process.env.JWT_SECRET);
    expect(payload._id).toBe(u._id.toString());
    expect(payload.email).toBe('bob@x.com');
    expect(payload.name).toBe('bob');
    const days = (payload.exp - Date.now() / 1000) / 86400;
    expect(days).toBeGreaterThan(6.99);
    expect(days).toBeLessThanOrEqual(7);
  });

  it('creates a reset token valid for an hour and stores only its hash', () => {
    const u = new User();
    const token = u.resetPassword();
    expect(token).toMatch(/^[0-9a-f]{48}$/);
    expect(u.passwordReset.token).not.toBe(token);
    expect(u.passwordReset.token).toBe(crypto.createHash('sha256').update(token).digest('hex'));
    const mins = (u.passwordReset.expirationDate - Date.now()) / 60000;
    expect(mins).toBeGreaterThan(59);
    expect(mins).toBeLessThanOrEqual(60);
  });

  it('checkToken accepts a good token and rejects wrong/expired ones', () => {
    const u = new User();
    const token = u.resetPassword();
    expect(u.checkToken(token)).toBe(true);
    expect(u.checkToken('nope')).toBe(false);
    expect(u.checkToken(undefined)).toBe(false);
    expect(u.checkToken({ $ne: 1 })).toBe(false);
    u.passwordReset.expirationDate = new Date(Date.now() - 1000);
    expect(u.checkToken(token)).toBe(false);
  });

  it('checkToken is false when no reset is pending, and clearPasswordReset makes a token single use', () => {
    const u = new User();
    expect(u.checkToken('anything')).toBe(false);
    const token = u.resetPassword();
    u.clearPasswordReset();
    expect(u.checkToken(token)).toBe(false);
  });
});

describe('Wishlist item model', () => {
  it('claim sets user and date; unClaim clears claim and purchase', () => {
    const item = new Item({ name: 'x', owner: oid() });
    const uid = oid();
    item.claim(uid);
    expect(item.claimedUser._id.toString()).toBe(uid);
    expect(item.dateClaimed).toBeInstanceOf(Date);
    item.purchase();
    expect(item.purchased.datePurchased).toBeInstanceOf(Date);
    item.unClaim();
    expect(item.claimedUser._id).toBeUndefined();
    expect(item.dateClaimed).toBeUndefined();
    expect(item.purchased?.datePurchased).toBeUndefined();
  });

  it('unPurchase clears only the purchase', () => {
    const item = new Item({ name: 'x', owner: oid() });
    item.claim(oid());
    item.purchase();
    item.unPurchase();
    expect(item.purchased?.datePurchased).toBeUndefined();
    expect(item.claimedUser._id).toBeDefined();
  });
});

describe('Wishlist model subscribers', () => {
  it('adds a subscriber once only', () => {
    const list = new List({ owner: oid() });
    const uid = oid();
    list.addSubscriber(uid);
    list.addSubscriber(uid);
    expect(list.subscribers).toHaveLength(1);
    expect(list.subscribers[0].userId.toString()).toBe(uid);
  });

  it('removes a subscriber', () => {
    const list = new List({ owner: oid() });
    const a = oid(), b = oid();
    list.addSubscriber(a);
    list.addSubscriber(b);
    list.removeSubscriber(a);
    expect(list.subscribers.map(s => s.userId.toString())).toEqual([b]);
  });
});
