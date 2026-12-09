import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { buildApp, models, bearer, oid, stubSave, fakeQuery } from './helpers.js';
import * as notificationService from '../src/notifications/notification-service.js';
import * as engagementCreate from '../src/engagement/list/create.js';
const app = buildApp();
const { List, Item, Engagement, User } = models;

afterEach(() => vi.restoreAllMocks());

describe('POST /wishlist (create)', () => {
  it('requires auth', async () => {
    expect((await request(app).post('/api/wishlist').send({})).status).toBe(401);
  });

  it('creates a list owned by the caller', async () => {
    stubSave();
    const uid = oid();
    const res = await request(app).post('/api/wishlist').set(bearer(uid)).send({ name: 'Birthday' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Birthday');
    expect(res.body.owner).toBe(uid);
    expect(res.body.items).toEqual([]);
  });

  it('allows an unnamed list but rejects a 1-char name', async () => {
    stubSave();
    expect((await request(app).post('/api/wishlist').set(bearer()).send({})).status).toBe(201);
    expect((await request(app).post('/api/wishlist').set(bearer()).send({ name: 'a' })).status).toBe(422);
  });
});

describe('GET /wishlist/:id', () => {
  const ownerId = oid();
  const viewerId = oid();
  const mkList = () => ({
    _id: oid(),
    owner: { _id: ownerId, name: 'owner' },
    items: [{ _id: oid(), name: 'thing', claimedUser: { _id: viewerId, name: 'viewer' }, claimedUserMessage: 'secret' }]
  });

  it('hides who claimed an item from the list owner', async () => {
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([mkList()]));
    vi.spyOn(engagementCreate, 'viewList').mockResolvedValue();
    const res = await request(app).get(`/api/wishlist/${oid()}`).set(bearer(ownerId));
    const item = res.body[0].items[0];
    expect(res.status).toBe(200);
    expect(item.claimedUser).toBeUndefined();
    expect(item.claimedUserMessage).toBeUndefined();
  });

  it('shows the claimer (looked up by name) to other logged-in users', async () => {
    const list = mkList();
    list.items[0].claimedUser = { _id: viewerId }; // as stored: id only
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([list]));
    const users = vi.spyOn(User, 'find').mockReturnValue(fakeQuery([{ _id: viewerId, name: 'viewer' }]));
    vi.spyOn(engagementCreate, 'viewList').mockResolvedValue();
    const res = await request(app).get(`/api/wishlist/${oid()}`).set(bearer(viewerId));
    expect(res.body[0].items[0].claimedUser).toEqual({ _id: viewerId, name: 'viewer' });
    expect(users).toHaveBeenCalledWith({ _id: { $in: [viewerId] } }, { name: 1 });
  });

  it('does not look up claimer names for owners or anonymous visitors', async () => {
    const users = vi.spyOn(User, 'find');
    vi.spyOn(List, 'find').mockImplementation(() => fakeQuery([mkList()]));
    vi.spyOn(engagementCreate, 'viewList').mockResolvedValue();
    await request(app).get(`/api/wishlist/${oid()}`).set(bearer(ownerId));
    await request(app).get(`/api/wishlist/${oid()}`);
    expect(users).not.toHaveBeenCalled();
  });

  it('only says "claimed" to anonymous visitors', async () => {
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([mkList()]));
    vi.spyOn(engagementCreate, 'viewList').mockResolvedValue();
    const res = await request(app).get(`/api/wishlist/${oid()}`);
    expect(res.body[0].items[0].claimedUser).toBe(true);
    expect(res.body[0].items[0].claimedUserMessage).toBeUndefined();
  });

  it('does not crash on a list whose owner account was deleted', async () => {
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([{ _id: oid(), owner: null, items: [{ claimedUser: { _id: oid() } }] }]));
    vi.spyOn(User, 'find').mockReturnValue(fakeQuery([]));
    vi.spyOn(engagementCreate, 'viewList').mockResolvedValue();
    const res = await request(app).get(`/api/wishlist/${oid()}`).set(bearer());
    expect(res.status).toBe(200);
  });

  it('only accepts whitelisted sort keys and valid ids', async () => {
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([]));
    expect((await request(app).post('/api/wishlist/query').set(bearer()).send({ owner: oid(), sort: '-name' })).status).toBe(200);
    expect((await request(app).post('/api/wishlist/query').set(bearer()).send({ owner: oid(), sort: { $where: 'x' } })).status).toBe(422);
    expect((await request(app).post('/api/wishlist/query').set(bearer()).send({ owner: { $ne: null } })).status).toBe(422);
    expect((await request(app).get('/api/wishlist/not-an-id')).status).toBe(422);
  });

  it('records a view engagement when a single list is returned', async () => {
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([mkList()]));
    vi.spyOn(User, 'find').mockReturnValue(fakeQuery([]));
    const view = vi.spyOn(engagementCreate, 'viewList').mockResolvedValue();
    await request(app).get(`/api/wishlist/${oid()}`).set(bearer(viewerId));
    expect(view).toHaveBeenCalledTimes(1);
  });

  it('queries by id', async () => {
    const id = oid();
    const find = vi.spyOn(List, 'find').mockReturnValue(fakeQuery([{ _id: id, owner: { _id: oid() }, items: [] }]));
    const res = await request(app).get(`/api/wishlist/${id}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(find).toHaveBeenCalledWith({ _id: id });
  });

  it('404s for a missing list', async () => {
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([]));
    const res = await request(app).get(`/api/wishlist/${oid()}`);
    expect(res.status).toBe(404);
  });
});

describe('POST /wishlist/query', () => {
  it('filters by owner', async () => {
    const find = vi.spyOn(List, 'find').mockReturnValue(fakeQuery([]));
    const owner = oid();
    const res = await request(app).post('/api/wishlist/query').set(bearer()).send({ owner });
    expect(res.status).toBe(200);
    expect(find).toHaveBeenCalledWith({ owner });
  });

  it('400s when no filter is given', async () => {
    const res = await request(app).post('/api/wishlist/query').set(bearer()).send({});
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('No filter');
  });
});

describe('PATCH /wishlist/:id (update)', () => {
  const mk = (uid) => new List({ owner: uid, name: 'old', address: 'old addr' });

  it('updates name/address/finishDate and notifies', async () => {
    const uid = oid();
    const list = mk(uid);
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    stubSave();
    const notify = vi.spyOn(notificationService, 'listUpdated').mockResolvedValue();
    const res = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid))
      .send({ name: 'new', address: 'new addr', finishDate: '2030-01-01' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('new');
    expect(res.body.address).toBe('new addr');
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify.mock.calls[0][1].name).toBe('old'); // diff baseline is the pre-update copy
  });

  it('keeps the address when omitted and clears it on null', async () => {
    const uid = oid();
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(mk(uid)));
    stubSave();
    vi.spyOn(notificationService, 'listUpdated').mockResolvedValue();
    const kept = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid)).send({ name: 'new' });
    expect(kept.body.address).toBe('old addr');
    const cleared = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid)).send({ address: null });
    expect(cleared.body.address).toBeNull();
  });

  it('404s when the list is not found / not owned', async () => {
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(null));
    const res = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer()).send({ name: 'new' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /wishlist/:id', () => {
  it('deletes the list and its items, scoped to the owner', async () => {
    const uid = oid();
    const itemIds = [oid(), oid()];
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery({ items: itemIds }));
    const delItems = vi.spyOn(Item, 'deleteMany').mockReturnValue(fakeQuery({}));
    const delList = vi.spyOn(List, 'deleteOne').mockReturnValue(fakeQuery({}));
    const delViews = vi.spyOn(Engagement, 'deleteMany').mockReturnValue(fakeQuery({}));
    const id = oid();
    const res = await request(app).delete(`/api/wishlist/${id}`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(delItems).toHaveBeenCalledWith({ owner: uid, _id: { $in: itemIds } });
    expect(delList).toHaveBeenCalledWith({ _id: id, owner: uid });
    expect(delViews).toHaveBeenCalledTimes(1);
  });

  it("404s and deletes nothing for someone else's or a missing list", async () => {
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(null));
    const delItems = vi.spyOn(Item, 'deleteMany');
    const delList = vi.spyOn(List, 'deleteOne');
    const res = await request(app).delete(`/api/wishlist/${oid()}`).set(bearer());
    expect(res.status).toBe(404);
    expect(delItems).not.toHaveBeenCalled();
    expect(delList).not.toHaveBeenCalled();
  });
});

describe('subscribers', () => {
  it('POST /:id/subscriber subscribes the caller', async () => {
    const uid = oid();
    const list = new List({ owner: oid() });
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    stubSave();
    const res = await request(app).post(`/api/wishlist/${oid()}/subscriber`).set(bearer(uid));
    expect(res.status).toBe(201);
    expect(list.subscribers.map(s => s.userId.toString())).toEqual([uid]);
  });

  it('DELETE /:id/subscriber unsubscribes the caller', async () => {
    const uid = oid();
    const list = new List({ owner: oid() });
    list.addSubscriber(uid);
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    stubSave();
    const res = await request(app).delete(`/api/wishlist/${oid()}/subscriber`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(list.subscribers).toHaveLength(0);
  });

  it('400s when the list does not exist', async () => {
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(null));
    expect((await request(app).post(`/api/wishlist/${oid()}/subscriber`).set(bearer())).status).toBe(404);
    expect((await request(app).delete(`/api/wishlist/${oid()}/subscriber`).set(bearer())).status).toBe(404);
  });
});
