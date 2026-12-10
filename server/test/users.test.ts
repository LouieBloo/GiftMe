import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { buildApp, models, bearer, oid, stubSave, fakeQuery, quiet } from './helpers.js';
import * as emailService from '../src/emails/email-service.js';
import { hashResetToken } from '../src/lib/passwords.js';

const app = buildApp();
const { User } = models;

afterEach(() => vi.restoreAllMocks());

async function existingUser(password = 'password123') {
  const u = new User({ name: 'bob', email: 'bob@example.com' });
  await u.setPassword(password);
  return u;
}

describe('POST /users/register', () => {
  it('creates a user and returns a login token', async () => {
    let saved = null;
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    vi.spyOn(User.prototype, 'save').mockImplementation(async function () { saved = this; return this; });

    const res = await request(app).post('/api/users/register').send({ name: 'Bob', email: 'Bob@Example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(saved.name).toBe('bob');
    expect(saved.email).toBe('bob@example.com');
    expect(saved.pwAlgo).toBe('scrypt');
    expect(res.body._id).toBe(saved._id.toString());
    expect(jwt.verify(res.body.token, process.env.JWT_SECRET)._id).toBe(saved._id.toString());
    expect(JSON.stringify(res.body)).not.toMatch(/pwHash|pwSalt/);
  });

  it('403s when the email is taken', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(await existingUser()));
    const res = await request(app).post('/api/users/register').send({ name: 'Bob', email: 'bob@example.com', password: 'password123' });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: { email: { msg: 'Email Exists' } }, status: 403 });
  });

  it('403s (not 500) when a concurrent registration wins the unique index', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    vi.spyOn(User.prototype, 'save').mockRejectedValue(Object.assign(new Error('E11000 duplicate key'), { code: 11000 }));
    const res = await request(app).post('/api/users/register').send({ name: 'Bob', email: 'bob@example.com', password: 'password123' });
    expect(res.status).toBe(403);
  });

  it('rejects non-string fields (operator injection) with 422', async () => {
    const res = await request(app).post('/api/users/register').send({ name: { $gt: '' }, email: { $ne: 1 }, password: ['a', 'b'] });
    expect(res.status).toBe(422);
  });
});

describe('POST /users/login', () => {
  it('returns a token for valid credentials', async () => {
    const u = await existingUser();
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(u));
    const res = await request(app).post('/api/users/login').send({ email: 'bob@example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(u._id.toString());
    expect(jwt.verify(res.body.token, process.env.JWT_SECRET).email).toBe('bob@example.com');
  });

  it('401s on wrong password', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(await existingUser()));
    const res = await request(app).post('/api/users/login').send({ email: 'bob@example.com', password: 'nope' });
    expect(res.status).toBe(401);
    expect(res.body.error.password.msg).toBe('Invalid password');
  });

  it('401s on unknown user with the same body as a wrong password', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    const res = await request(app).post('/api/users/login').send({ email: 'x@example.com', password: 'password123' });
    expect(res.status).toBe(401);
    expect(res.body.error.password.msg).toBe('Invalid password');
  });

  it('422s on a malformed email or a non-string password', async () => {
    expect((await request(app).post('/api/users/login').send({ email: 'nope', password: 'x' })).status).toBe(422);
    expect((await request(app).post('/api/users/login').send({ email: 'a@b.com', password: { $ne: null } })).status).toBe(422);
    expect((await request(app).post('/api/users/login').send({ email: { $ne: null }, password: 'x' })).status).toBe(422);
  });

  it('upgrades a legacy password hash to scrypt on successful login', async () => {
    const crypto = await import('node:crypto');
    const salt = 'abcdef0123456789abcdef0123456789';
    const u = new User({
      name: 'bob', email: 'bob@example.com', pwSalt: salt,
      pwHash: crypto.pbkdf2Sync('password123', salt, 1000, 64, 'sha512').toString('hex')
    });
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(u));
    const save = stubSave();
    const res = await request(app).post('/api/users/login').send({ email: 'bob@example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(u.pwAlgo).toBe('scrypt');
    expect(save).toHaveBeenCalled();
    expect(await u.validPassword('password123')).toBe(true);
  });

  it('still logs in if the hash upgrade cannot be saved', async () => {
    quiet();
    const crypto = await import('node:crypto');
    const salt = 'abcdef0123456789abcdef0123456789';
    const u = new User({
      name: 'bob', email: 'bob@example.com', pwSalt: salt,
      pwHash: crypto.pbkdf2Sync('password123', salt, 1000, 64, 'sha512').toString('hex')
    });
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(u));
    vi.spyOn(User.prototype, 'save').mockRejectedValue(new Error('db down'));
    const res = await request(app).post('/api/users/login').send({ email: 'bob@example.com', password: 'password123' });
    expect(res.status).toBe(200);
  });
});

describe('GET /users/:id', () => {
  it('requires auth', async () => {
    expect((await request(app).get(`/api/users/${oid()}`)).status).toBe(401);
  });

  it('returns only the public profile fields', async () => {
    const spy = vi.spyOn(User, 'findById').mockReturnValue(fakeQuery({ _id: 'x', name: 'bob', lastOnline: 'now' }));
    const id = oid();
    const res = await request(app).get(`/api/users/${id}`).set(bearer());
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('bob');
    expect(spy).toHaveBeenCalledWith(id, { name: 1, lastOnline: 1 });
  });

  it('404s for an unknown user and 422s for a malformed id', async () => {
    vi.spyOn(User, 'findById').mockReturnValue(fakeQuery(null));
    expect((await request(app).get(`/api/users/${oid()}`).set(bearer())).status).toBe(404);
    expect((await request(app).get('/api/users/not-an-id').set(bearer())).status).toBe(422);
  });
});

describe('password reset flow', () => {
  it('answers 200 even when the email is unknown (no account enumeration)', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    const send = vi.spyOn(emailService, 'sendEmail').mockResolvedValue();
    const res = await request(app).post('/api/users/reset-password').send({ email: 'x@example.com' });
    expect(res.status).toBe(200);
    expect(res.body).toBe('Ok');
    expect(send).not.toHaveBeenCalled();
  });

  it('stores only a hash of the token and emails the raw token', async () => {
    const u = await existingUser();
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(u));
    const save = stubSave();
    const send = vi.spyOn(emailService, 'sendEmail').mockResolvedValue();
    const res = await request(app).post('/api/users/reset-password').send({ email: 'bob@example.com' });
    expect(res.status).toBe(200);
    expect(save).toHaveBeenCalled();
    const url = send.mock.calls[0][3].resetPasswordUrl;
    const rawToken = url.split('/reset-password/')[1];
    expect(rawToken).toMatch(/^[0-9a-f]{48}$/);
    expect(u.passwordReset.token).toBe(hashResetToken(rawToken));
    expect(send.mock.calls[0].slice(0, 3)).toEqual(['bob@example.com', null, emailService.templateIds.resetPassword]);
  });

  it('still answers 200 when the email provider fails', async () => {
    quiet();
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(await existingUser()));
    stubSave();
    vi.spyOn(emailService, 'sendEmail').mockRejectedValue(new Error('sendgrid down'));
    const res = await request(app).post('/api/users/reset-password').send({ email: 'bob@example.com' });
    expect(res.status).toBe(200);
  });

  it('matches mixed-case emails the same way registration normalizes them', async () => {
    const find = vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    await request(app).post('/api/users/reset-password').send({ email: 'Bob@Example.COM' });
    expect(find).toHaveBeenCalledWith({ email: 'bob@example.com' });
  });

  it('change-password: 404 for an unknown token', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    const res = await request(app).post('/api/users/change-password').send({ token: 'abc', password: 'newpassword1' });
    expect(res.status).toBe(404);
  });

  it('change-password: looks the user up by the token hash', async () => {
    const find = vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    await request(app).post('/api/users/change-password').send({ token: 'abc', password: 'newpassword1' });
    expect(find).toHaveBeenCalledWith({ 'passwordReset.token': hashResetToken('abc') });
  });

  it('change-password: 401 for an expired token', async () => {
    const u = await existingUser();
    const token = u.resetPassword();
    u.passwordReset.expirationDate = new Date(Date.now() - 1000);
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(u));
    const res = await request(app).post('/api/users/change-password').send({ token, password: 'newpassword1' });
    expect(res.status).toBe(401);
  });

  it('change-password: sets the new password and burns the token', async () => {
    const u = await existingUser('oldpassword1');
    const token = u.resetPassword();
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(u));
    const save = stubSave();
    const res = await request(app).post('/api/users/change-password').send({ token, password: 'newpassword1' });
    expect(res.status).toBe(200);
    expect(save).toHaveBeenCalled();
    expect(await u.validPassword('newpassword1')).toBe(true);
    expect(await u.validPassword('oldpassword1')).toBe(false);
    expect(u.passwordReset?.token).toBeUndefined();
    expect(u.checkToken(token)).toBe(false); // can't be replayed
  });

  it('change-password: rejects short passwords and non-string tokens', async () => {
    expect((await request(app).post('/api/users/change-password').send({ token: 'abc', password: 'short' })).status).toBe(422);
    expect((await request(app).post('/api/users/change-password').send({ token: { $ne: 1 }, password: 'newpassword1' })).status).toBe(422);
  });
});
