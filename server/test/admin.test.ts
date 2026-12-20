import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { buildApp, models, bearer, oid, fakeQuery } from './helpers.js';
import ApplicationLog from '../src/models/application-log.js';

const app = buildApp();
const { User } = models;

afterEach(() => vi.restoreAllMocks());

const asAdmin = (id = oid()) => {
  vi.spyOn(User, 'findById').mockReturnValue(fakeQuery({ _id: id, isAdmin: true }));
  return bearer(id);
};

describe('admin gate', () => {
  it('401s without a token', async () => {
    expect((await request(app).get('/api/admin/check')).status).toBe(401);
  });

  it('403s for a user who is not an admin', async () => {
    vi.spyOn(User, 'findById').mockReturnValue(fakeQuery({ isAdmin: false }));
    const res = await request(app).get('/api/admin/stats').set(bearer());
    expect(res.status).toBe(403);
  });

  it('403s for a disabled admin', async () => {
    vi.spyOn(User, 'findById').mockReturnValue(fakeQuery({ isAdmin: true, disabled: true }));
    expect((await request(app).get('/api/admin/check').set(bearer())).status).toBe(403);
  });

  it('lets an admin through', async () => {
    const auth = asAdmin();
    const res = await request(app).get('/api/admin/check').set(auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ isAdmin: true });
  });
});

describe('PATCH /admin/users/:id', () => {
  it("won't let an admin demote or disable themselves", async () => {
    const id = oid();
    vi.spyOn(User, 'findById').mockReturnValue(fakeQuery({ isAdmin: true }));
    const update = vi.spyOn(User, 'findByIdAndUpdate');
    const res = await request(app).patch(`/api/admin/users/${id}`).set(bearer(id)).send({ isAdmin: false });
    expect(res.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects non-boolean values', async () => {
    const auth = asAdmin();
    const res = await request(app).patch(`/api/admin/users/${oid()}`).set(auth).send({ isAdmin: { $ne: 1 } });
    expect(res.status).toBe(422);
  });

  it('disables another user', async () => {
    const auth = asAdmin();
    const target = oid();
    const update = vi.spyOn(User, 'findByIdAndUpdate').mockReturnValue(fakeQuery({ _id: target, disabled: true }));
    const res = await request(app).patch(`/api/admin/users/${target}`).set(auth).send({ disabled: true });
    expect(res.status).toBe(200);
    expect(update.mock.calls[0][1]).toEqual({ $set: { disabled: true } });
  });
});

describe('GET /admin/users', () => {
  it('escapes the search text before using it as a regex', async () => {
    const auth = asAdmin();
    vi.spyOn(User, 'countDocuments').mockResolvedValue(0 as never);
    const q: any = fakeQuery([]);
    q.skip = () => q; q.limit = () => q;
    const find = vi.spyOn(User, 'find').mockReturnValue(q);
    const res = await request(app).get('/api/admin/users').query({ search: 'a.*(' }).set(auth);
    expect(res.status).toBe(200);
    expect(JSON.stringify(find.mock.calls[0][0])).toContain('a\\\\.\\\\*\\\\(');
  });

  it('rejects an unknown sort field', async () => {
    const auth = asAdmin();
    expect((await request(app).get('/api/admin/users').query({ sort: 'pwHash' }).set(auth)).status).toBe(422);
  });
});

describe('/admin/logs', () => {
  it('requires olderThanDays to delete', async () => {
    const auth = asAdmin();
    const del = vi.spyOn(ApplicationLog, 'deleteMany');
    const res = await request(app).delete('/api/admin/logs').set(auth);
    expect(res.status).toBe(422);
    expect(del).not.toHaveBeenCalled();
  });

  it('deletes entries older than the cutoff', async () => {
    const auth = asAdmin();
    const del = vi.spyOn(ApplicationLog, 'deleteMany').mockReturnValue(fakeQuery({ deletedCount: 3 }));
    const res = await request(app).delete('/api/admin/logs').query({ olderThanDays: 7 }).set(auth);
    expect(res.body).toEqual({ deleted: 3 });
    expect(del.mock.calls[0][0]).toHaveProperty('createdAt.$lt');
  });
});

describe('repeated / object query params', () => {
  // Express 5 parses ?x=1&x=2 into an array (brackets and nested objects are not parsed)
  it.each([
    '/api/admin/users?search=a&search=b',
    '/api/admin/users?sort=name&sort=email',
    '/api/admin/users?page=1&page=2',
    '/api/admin/logs?source=a&source=b',
    '/api/admin/logs?level=error&level=warn',
    '/api/admin/logs?search=a&search=b',
    '/api/admin/logs?from=2020-01-01&from=2021-01-01',
    '/api/admin/stats?days=7&days=8',
  ])('422s %s before touching the database', async (url) => {
    const auth = asAdmin();
    const res = await request(app).get(url).set(auth);
    expect(res.status).toBe(422);
  });

  it('refuses array olderThanDays for log deletion', async () => {
    const auth = asAdmin();
    const del = vi.spyOn(ApplicationLog, 'deleteMany');
    const res = await request(app).delete('/api/admin/logs?olderThanDays=0&olderThanDays=1').set(auth);
    expect(res.status).toBe(422);
    expect(del).not.toHaveBeenCalled();
  });
});

describe('privilege escalation', () => {
  it('registration ignores isAdmin / disabled sent by the client', async () => {
    let saved: any = null;
    vi.spyOn(User, 'findOne').mockReturnValue(fakeQuery(null));
    vi.spyOn(User.prototype, 'save').mockImplementation(async function () { saved = this; return this; });
    const res = await request(app).post('/api/users/register')
      .send({ name: 'Eve', email: 'eve@example.com', password: 'password123', isAdmin: true, 'isAdmin ': true });
    expect(res.status).toBe(200);
    expect(saved.isAdmin).toBe(false);
  });

  it('a token claiming isAdmin does not grant access when the database says no', async () => {
    vi.spyOn(User, 'findById').mockReturnValue(fakeQuery({ isAdmin: false }));
    const id = oid();
    const forged = (await import('./helpers.js')).tokenFor(id, { isAdmin: true, role: 'admin' });
    const res = await request(app).get('/api/admin/check').set({ Authorization: `Bearer ${forged}` });
    expect(res.status).toBe(403);
  });

  it('a token signed with the wrong secret or alg none is rejected', async () => {
    const jwt = (await import('jsonwebtoken')).default;
    const bad = jwt.sign({ _id: oid(), isAdmin: true }, 'not-the-secret');
    expect((await request(app).get('/api/admin/check').set({ Authorization: `Bearer ${bad}` })).status).toBe(401);
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ _id: oid(), isAdmin: true })).toString('base64url')}.`;
    expect((await request(app).get('/api/admin/check').set({ Authorization: `Bearer ${none}` })).status).toBe(401);
  });

  it.each([
    ['get', '/api/admin/stats'], ['get', '/api/admin/users'], ['get', '/api/admin/logs'],
    ['patch', `/api/admin/users/${oid()}`], ['delete', '/api/admin/logs?olderThanDays=0'],
  ])('%s %s is 403 for a normal user and 401 for anonymous', async (method, url) => {
    vi.spyOn(User, 'findById').mockReturnValue(fakeQuery({ isAdmin: false }));
    const find = vi.spyOn(User, 'find');
    const del = vi.spyOn(ApplicationLog, 'deleteMany');
    const update = vi.spyOn(User, 'findByIdAndUpdate');
    expect(((await (request(app) as any)[method](url).set(bearer()).send({ isAdmin: true })).status)).toBe(403);
    expect(((await (request(app) as any)[method](url).send({ isAdmin: true })).status)).toBe(401);
    expect(find).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});
