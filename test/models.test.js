import { describe, it, expect, afterEach, vi } from 'vitest';
import { models, oid, require } from './helpers.js';

const jwt = require('jsonwebtoken');
const { User, List, Item } = models;

afterEach(() => vi.restoreAllMocks());

describe('User model', () => {
  it('hashes and validates passwords', () => {
    const u = new User();
    u.setPassword('correct horse');
    expect(u.pwSalt).toHaveLength(32);
    expect(u.pwHash).toMatch(/^[0-9a-f]{128}$/);
    expect(u.validPassword('correct horse')).toBe(true);
    expect(u.validPassword('wrong')).toBe(false);
  });

  it('uses a fresh salt each time', () => {
    const a = new User(); a.setPassword('same');
    const b = new User(); b.setPassword('same');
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

  it('creates a reset token valid for an hour', () => {
    const u = new User();
    u.resetPassword();
    expect(u.passwordReset.token).toHaveLength(20);
    const mins = (u.passwordReset.expirationDate - Date.now()) / 60000;
    expect(mins).toBeGreaterThan(59);
    expect(mins).toBeLessThanOrEqual(60);
  });

  it('checkToken accepts a good token and rejects wrong/expired ones', () => {
    const u = new User();
    u.resetPassword();
    expect(u.checkToken(u.passwordReset.token)).toBe(true);
    expect(u.checkToken('nope')).toBe(false);
    u.passwordReset.expirationDate = new Date(Date.now() - 1000);
    expect(u.checkToken(u.passwordReset.token)).toBe(false);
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
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const list = new List({ owner: oid() });
    const uid = oid();
    list.addSubscriber(uid);
    list.addSubscriber(uid);
    expect(list.subscribers).toHaveLength(1);
    expect(list.subscribers[0].userId.toString()).toBe(uid);
  });

  it('removes a subscriber', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const list = new List({ owner: oid() });
    const a = oid(), b = oid();
    list.addSubscriber(a);
    list.addSubscriber(b);
    list.removeSubscriber(a);
    expect(list.subscribers.map(s => s.userId.toString())).toEqual([b]);
  });
});
