import { vi } from 'vitest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import User from '../src/models/user.js';
import List from '../src/models/wishlist.js';
import Item from '../src/models/wishlist-item.js';
import Engagement from '../src/models/engagement.js';
import Notification from '../src/models/notification.js';

export { mongoose };
export const models = { User, List, Item, Engagement, Notification };

export const oid = () => new mongoose.Types.ObjectId().toString();

export const buildApp = (options?: Parameters<typeof createApp>[0]) => createApp(options);

export function tokenFor(userId: string = oid(), extra: Record<string, unknown> = {}) {
  return jwt.sign({ _id: userId, email: 'a@b.com', name: 'a', ...extra }, process.env.JWT_SECRET as string, { expiresIn: '1h' });
}

export const bearer = (userId?: string) => ({ Authorization: `Bearer ${tokenFor(userId)}` });

/** A chainable, awaitable stand-in for a mongoose Query. */
export function fakeQuery(result: unknown, { reject = false } = {}): any {
  const settle = () => (reject ? Promise.reject(result) : Promise.resolve(result));
  const q: any = {
    populate: () => q,
    sort: () => q,
    lean: () => q,
    select: () => q,
    then: (res, rej) => settle().then(res, rej),
    catch: (rej) => settle().catch(rej)
  };
  return q;
}

/** Makes Document#save resolve with the document itself instead of hitting a DB. */
export function stubSave() {
  return vi.spyOn(mongoose.Model.prototype, 'save').mockImplementation(async function () { return this; });
}

/** Silences expected console noise for the duration of a test. */
export const quiet = () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
};
