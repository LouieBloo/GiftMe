import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { buildApp, models, bearer, oid, require, stubSave, fakeQuery } from './helpers.js';

const jwt = require('jsonwebtoken');
const emailService = require('../src/emails/email-service');
const app = buildApp();
const { User } = models;

afterEach(() => vi.restoreAllMocks());

function existingUser(password = 'password123') {
  const u = new User({ name: 'bob', email: 'bob@example.com' });
  u.setPassword(password);
  return u;
}

describe('POST /users/register', () => {
  it('creates a user and returns a login token', async () => {
    let saved = null;
    vi.spyOn(User.prototype, 'save').mockImplementation(async function () { saved = this; return this; });
    // 1st lookup is the duplicate check (nobody yet); passport's later lookup (callback form) finds the new user
    vi.spyOn(User, 'findOne')
      .mockImplementationOnce(() => fakeQuery(null))
      .mockImplementation((q, cb) => cb(null, saved));

    const res = await request(app).post('/users/register').send({ name: 'Bob', email: 'Bob@Example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(saved.name).toBe('bob');
    expect(saved.email).toBe('bob@example.com');
    expect(saved.pwHash).toBeTruthy();
    expect(res.body._id).toBe(saved._id.toString());
    expect(jwt.verify(res.body.token, process.env.JWT_SECRET)._id).toBe(saved._id.toString());
  });

  it('403s when the email is taken', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(existingUser()));
    const res = await request(app).post('/users/register').send({ name: 'Bob', email: 'bob@example.com', password: 'password123' });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ email: { msg: 'Email Exists' } });
  });
});

describe('POST /users/login', () => {
  it('returns a token for valid credentials', async () => {
    const u = existingUser();
    vi.spyOn(User, 'findOne').mockImplementation((q, cb) => cb(null, u));
    const res = await request(app).post('/users/login').send({ email: 'bob@example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(u._id.toString());
    expect(jwt.verify(res.body.token, process.env.JWT_SECRET).email).toBe('bob@example.com');
  });

  it('401s on wrong password', async () => {
    vi.spyOn(User, 'findOne').mockImplementation((q, cb) => cb(null, existingUser()));
    const res = await request(app).post('/users/login').send({ email: 'bob@example.com', password: 'nope' });
    expect(res.status).toBe(401);
    expect(res.body.error.password.msg).toBe('Invalid password');
  });

  it('401s on unknown user', async () => {
    vi.spyOn(User, 'findOne').mockImplementation((q, cb) => cb(null, null));
    const res = await request(app).post('/users/login').send({ email: 'x@example.com', password: 'password123' });
    expect(res.status).toBe(401);
  });

  it('422s on a malformed email', async () => {
    const res = await request(app).post('/users/login').send({ email: 'nope', password: 'x' });
    expect(res.status).toBe(422);
  });
});

describe('GET /users/:id', () => {
  it('requires auth', async () => {
    expect((await request(app).get(`/users/${oid()}`)).status).toBe(401);
  });

  it('returns the public profile fields', async () => {
    const spy = vi.spyOn(User, 'findById').mockReturnValue(fakeQuery({ _id: 'x', name: 'bob', lastOnline: 'now' }));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const id = oid();
    const res = await request(app).get(`/users/${id}`).set(bearer());
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('bob');
    expect(spy).toHaveBeenCalledWith(id, { name: 1, lastOnline: 1 });
  });
});

describe('password reset flow', () => {
  it('404s when the email is unknown', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    const res = await request(app).post('/users/reset-password').send({ email: 'x@example.com' });
    expect(res.status).toBe(404);
  });

  it('sets a reset token, saves, and emails the user', async () => {
    const u = existingUser();
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(u));
    const save = stubSave();
    const send = vi.spyOn(emailService, 'sendEmail').mockResolvedValue();
    const res = await request(app).post('/users/reset-password').send({ email: 'bob@example.com' });
    expect(res.status).toBe(200);
    expect(res.body).toBe('Ok');
    expect(u.passwordReset.token).toHaveLength(20);
    expect(save).toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith('bob@example.com', null, emailService.templateIds.resetPassword,
      { resetPasswordUrl: expect.stringContaining('/reset-password/' + u.passwordReset.token) });
  });

  it('change-password: 404 for an unknown token', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    const res = await request(app).post('/users/change-password').send({ token: 'abc', password: 'newpassword1' });
    expect(res.status).toBe(404);
  });

  it('change-password: 401 for an expired token', async () => {
    const u = existingUser();
    u.resetPassword();
    u.passwordReset.expirationDate = new Date(Date.now() - 1000);
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(u));
    const res = await request(app).post('/users/change-password').send({ token: u.passwordReset.token, password: 'newpassword1' });
    expect(res.status).toBe(401);
  });

  it('change-password: sets the new password on a valid token', async () => {
    const u = existingUser('oldpassword1');
    u.resetPassword();
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(u));
    const save = stubSave();
    const res = await request(app).post('/users/change-password').send({ token: u.passwordReset.token, password: 'newpassword1' });
    expect(res.status).toBe(200);
    expect(save).toHaveBeenCalled();
    expect(u.validPassword('newpassword1')).toBe(true);
    expect(u.validPassword('oldpassword1')).toBe(false);
  });

  it('change-password: rejects short passwords', async () => {
    const res = await request(app).post('/users/change-password').send({ token: 'abc', password: 'short' });
    expect(res.status).toBe(422);
  });
});
