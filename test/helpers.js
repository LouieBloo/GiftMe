// Test helpers. The app sources are CommonJS, so they are loaded with a native
// require (shared module cache => the same mongoose singleton the code under test uses).
import { createRequire } from 'node:module';
import { vi } from 'vitest';

export const require = createRequire(import.meta.url);

export const mongoose = require('mongoose');
require('../src/models/models');
require('../src/authentication/passport');

const express = require('express');
const passport = require('passport');
const jwt = require('jsonwebtoken');
const createError = require('http-errors');

export const models = {
  User: mongoose.model('users'),
  List: mongoose.model('wishlist'),
  Item: mongoose.model('wishlist_item'),
  Engagement: mongoose.model('engagement'),
  Notification: mongoose.model('notifications')
};

export const oid = () => new mongoose.Types.ObjectId().toString();

export function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(passport.initialize());
  app.use('/', require('../routes/router'));
  app.use((req, res, next) => next(createError(404)));
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({ error: err, status: err.status });
  });
  return app;
}

export function tokenFor(userId = oid(), extra = {}) {
  return jwt.sign({ _id: userId, email: 'a@b.com', name: 'a', ...extra }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

export const bearer = (userId) => ({ Authorization: `Bearer ${tokenFor(userId)}` });

/** A chainable, awaitable stand-in for a mongoose Query. */
export function fakeQuery(result, { reject = false } = {}) {
  const settle = () => (reject ? Promise.reject(result) : Promise.resolve(result));
  const q = {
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
