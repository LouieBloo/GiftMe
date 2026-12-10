import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { buildApp, models, bearer, oid, fakeQuery, quiet } from './helpers.js';

const app = buildApp();
afterEach(() => vi.restoreAllMocks());

describe('app basics', () => {
  it('GET / answers', async () => {
    const res = await request(app).get('/api/');
    expect(res.status).toBe(200);
    expect(res.text).toBe('beating...');
  });

  it('unknown route is a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe(404);
  });

  it('serves the icon whitelist without auth', async () => {
    const res = await request(app).get('/api/wishlist/item/icons');
    expect(res.status).toBe(200);
    expect(res.body).toContain('card_giftcard');
  });

  it('serves the full icon list without auth', async () => {
    const res = await request(app).get('/api/wishlist/item/icons/all');
    expect(res.status).toBe(200);
    expect(res.body).toContain('card_giftcard');
    expect(res.body.length).toBeGreaterThan(1000);
  });

  it('sets security headers and does not advertise express', async () => {
    const res = await request(app).get('/api/');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('answers malformed JSON with a 400, not a 500', async () => {
    const res = await request(app).post('/api/users/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
});

describe('authentication middleware', () => {
  it('rejects requests without a token', async () => {
    const res = await request(app).get('/api/users/tokenCheck');
    expect(res.status).toBe(401);
  });

  it('rejects a token signed with the wrong secret', async () => {
    const t = jwt.sign({ _id: oid() }, 'some-other-secret');
    const res = await request(app).get('/api/users/tokenCheck').set('Authorization', `Bearer ${t}`);
    expect(res.status).toBe(401);
  });

  it('rejects an unsigned (alg=none) token', async () => {
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const t = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ _id: oid() })}.`;
    const res = await request(app).get('/api/users/tokenCheck').set('Authorization', `Bearer ${t}`);
    expect(res.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const t = jwt.sign({ _id: oid() }, process.env.JWT_SECRET, { expiresIn: -10 });
    const res = await request(app).get('/api/users/tokenCheck').set('Authorization', `Bearer ${t}`);
    expect(res.status).toBe(401);
  });

  it('accepts a valid token and exposes the user id', async () => {
    const id = oid();
    const res = await request(app).get('/api/users/tokenCheck').set(bearer(id));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ userId: id });
  });

  it('optional-auth routes work with no token and with a garbage token', async () => {
    vi.spyOn(models.List, 'find').mockReturnValue(fakeQuery([{ _id: oid(), owner: { _id: oid() }, items: [] }]));
    const url = '/api/wishlist/shared/abcdefghijklmnop1234';
    expect((await request(app).get(url)).status).toBe(200);
    const bad = await request(app).get(url).set('Authorization', 'Bearer garbage');
    expect(bad.status).toBe(200);
  });

  it('an invalid token on an optional-auth route is treated as anonymous', async () => {
    const ownerId = oid();
    vi.spyOn(models.List, 'find').mockReturnValue(fakeQuery([
      { _id: oid(), owner: { _id: ownerId }, items: [{ claimedUser: { _id: oid() } }] }
    ]));
    const res = await request(app).get('/api/wishlist/shared/abcdefghijklmnop1234').set('Authorization', 'Bearer garbage');
    expect(res.body[0].items[0].claimedUser).toBe(true); // anonymous view: only "claimed"
  });
});

describe('route manager', () => {
  it('returns 422 with mapped errors on validation failure', async () => {
    const res = await request(app).post('/api/users/register').send({ name: 'a', email: 'bad', password: 'x' });
    expect(res.status).toBe(422);
    expect(res.body.error.name.msg).toMatch(/2-60/);
    expect(res.body.error.email.msg).toBe('Valid email required');
    expect(res.body.error.password.msg).toMatch(/8-36/);
  });

  it('uses the thrown status and error body from handlers', async () => {
    vi.spyOn(models.List, 'find').mockReturnValue(fakeQuery([]));
    const res = await request(app).get('/api/wishlist/shared/abcdefghijklmnop1234');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'List not found' }, status: 404 });
  });

  it('turns unexpected errors into a generic 500 without leaking details', async () => {
    quiet();
    vi.spyOn(models.List, 'find').mockImplementation(() => { throw new Error('mongo://user:secret@host exploded'); });
    const res = await request(app).get('/api/wishlist/shared/abcdefghijklmnop1234');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toMatch(/secret|exploded/);
  });
});

describe('rate limiting', () => {
  it('is skipped in tests but blocks repeated credential attempts once enabled', async () => {
    const config = (await import('../config/main-app-config.js')).default;
    vi.spyOn(models.User, 'findOne').mockResolvedValue(null);
    const send = () => request(app).post('/api/users/reset-password').send({ email: 'a@b.com' });

    expect((await send()).status).toBe(200); // disabled under NODE_ENV=test

    config.rateLimit.enabled = true;
    try {
      let last;
      for (let i = 0; i < config.rateLimit.max + 1; i++) last = await send();
      expect(last.status).toBe(429);
      expect(last.body.message).toMatch(/Too many/);
    } finally {
      config.rateLimit.enabled = false;
    }
  });
});
