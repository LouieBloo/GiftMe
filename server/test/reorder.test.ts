import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { buildApp, models, bearer, oid, stubSave, fakeQuery } from './helpers.js';
import * as notificationService from '../src/notifications/notification-service.js';
const app = buildApp();
const { List } = models;

afterEach(() => vi.restoreAllMocks());

describe('PUT /wishlist/:id/order', () => {
  const put = (id: string, uid: string, body: unknown) => request(app).put(`/api/wishlist/${id}/order`).set(bearer(uid)).send(body as any);
  const setup = () => {
    const [a, b, c] = [oid(), oid(), oid()];
    const list: any = { items: [a, b, c] };
    const find = vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    const save = vi.fn().mockResolvedValue(undefined);
    list.save = save;
    const notified = Object.keys(notificationService).filter(k => typeof (notificationService as any)[k] === 'function')
      .map(k => vi.spyOn(notificationService as any, k));
    return { a, b, c, list, find, save, notified };
  };

  it('requires auth', async () => {
    expect((await request(app).put(`/api/wishlist/${oid()}/order`).send({ items: [] })).status).toBe(401);
  });

  it('persists the new order for the owner, scoped by owner, without notifying', async () => {
    const { a, b, c, list, find, save, notified } = setup();
    const uid = oid(), id = oid();
    const res = await put(id, uid, { items: [c, a, b] });
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([c, a, b]);
    expect(list.items).toEqual([c, a, b]);
    expect(save).toHaveBeenCalledTimes(1);
    expect(find).toHaveBeenCalledWith({ _id: id, owner: uid });
    notified.forEach(n => expect(n).not.toHaveBeenCalled());
  });

  it('404s for a missing or foreign list and saves nothing', async () => {
    const find = vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(null));
    const save = stubSave();
    const uid = oid(), id = oid();
    expect((await put(id, uid, { items: [oid()] })).status).toBe(404);
    expect(find).toHaveBeenCalledWith({ _id: id, owner: uid });
    expect(save).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing id', (s) => [s.a, s.b]],
    ['an extra id', (s) => [s.a, s.b, s.c, oid()]],
    ['a different id', (s) => [s.a, s.b, oid()]],
    ['a duplicate id', (s) => [s.a, s.a, s.b]],
    ['an invalid id', (s) => [s.a, s.b, 'nope']],
    ['non-string ids', (s) => [s.a, s.b, { $ne: 1 }]],
  ])('400s on %s', async (_n, build) => {
    const s = setup();
    const res = await put(oid(), oid(), { items: build(s) });
    expect(res.status).toBe(400);
    expect(s.save).not.toHaveBeenCalled();
    expect(s.list.items).toEqual([s.a, s.b, s.c]);
  });

  it('400s when items is not an array', async () => {
    const s = setup();
    expect((await put(oid(), oid(), { items: 'x' })).status).toBe(400);
    expect((await put(oid(), oid(), {})).status).toBe(400);
    expect(s.save).not.toHaveBeenCalled();
  });
});
