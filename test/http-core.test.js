import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { buildApp, models, bearer, oid, fakeQuery, tokenFor } from './helpers.js';

const app = buildApp();
afterEach(() => vi.restoreAllMocks());

describe('app basics', () => {
  it('GET / answers', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toBe('beating...');
  });

  it('unknown route is a JSON 404', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe(404);
  });

  it('serves the icon whitelist without auth', async () => {
    const res = await request(app).get('/wishlist/item/icons');
    expect(res.status).toBe(200);
    expect(res.body).toContain('card_giftcard');
  });
});

describe('authentication middleware', () => {
  it('rejects requests without a token', async () => {
    const res = await request(app).get('/users/tokenCheck');
    expect(res.status).toBe(401);
  });

  it('rejects a token signed with the wrong secret', async () => {
    const res = await request(app).get('/users/tokenCheck').set('Authorization', 'Bearer abc.def.ghi');
    expect(res.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const jwt = (await import('./helpers.js')).require('jsonwebtoken');
    const t = jwt.sign({ _id: oid() }, process.env.JWT_SECRET, { expiresIn: -10 });
    const res = await request(app).get('/users/tokenCheck').set('Authorization', `Bearer ${t}`);
    expect(res.status).toBe(401);
  });

  it('accepts a valid token and exposes the user id', async () => {
    const id = oid();
    const res = await request(app).get('/users/tokenCheck').set(bearer(id));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ userId: id });
  });

  it('optional-auth routes work with no token and with a garbage token', async () => {
    vi.spyOn(models.List, 'findById').mockReturnValue(fakeQuery({ _id: 'x' }));
    const id = oid();
    expect((await request(app).get(`/wishlist/${id}/exists`)).status).toBe(200);
    const bad = await request(app).get(`/wishlist/${id}/exists`).set('Authorization', 'Bearer garbage');
    expect(bad.status).toBe(200);
  });
});

describe('route manager', () => {
  it('returns 422 with mapped errors on validation failure', async () => {
    const res = await request(app).post('/users/register').send({ name: 'a', email: 'bad', password: 'x' });
    expect(res.status).toBe(422);
    expect(res.body.error.name.msg).toMatch(/2-60/);
    expect(res.body.error.email.msg).toBe('Valid email required');
    expect(res.body.error.password.msg).toMatch(/8-36/);
  });

  it('uses the thrown status and error body from handlers', async () => {
    // exists.js turns a lookup failure into 404
    vi.spyOn(models.List, 'findById').mockReturnValue(fakeQuery(new Error('boom'), { reject: true }));
    const res = await request(app).get(`/wishlist/${oid()}/exists`);
    expect(res.status).toBe(404);
    expect(res.body).toBe('Not Found');
  });
});
