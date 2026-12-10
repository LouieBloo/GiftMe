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

const TOKEN = 'abcdefghijklmnop1234';
const GUEST = 'g'.repeat(40);

describe('GET /wishlist/shared/:token (public view)', () => {
  const ownerId = oid();
  const viewerId = oid();
  const mkList = (extra = {}) => ({
    _id: oid(),
    owner: { _id: ownerId, name: 'owner' },
    address: '1 Secret St',
    shareToken: TOKEN,
    visibility: 'link',
    subscribers: [{ userId: viewerId }],
    pendingNotificationJobId: 'job-1',
    items: [{ _id: oid(), name: 'thing', claimedUser: { _id: viewerId }, claimedUserMessage: 'secret' }],
    ...extra
  });
  const shared = (token = TOKEN) => request(app).get(`/api/wishlist/shared/${token}`);
  const stub = (lists = [mkList()]) => {
    vi.spyOn(engagementCreate, 'viewList').mockResolvedValue();
    return vi.spyOn(List, 'find').mockReturnValue(fakeQuery(lists));
  };

  it('only looks up lists that are link-shared, by token', async () => {
    const find = stub();
    const res = await shared();
    expect(res.status).toBe(200);
    expect(find).toHaveBeenCalledWith({ shareToken: TOKEN, visibility: 'link' });
  });

  it('404s for a private or unknown list, and 422s on a malformed token', async () => {
    stub([]);
    expect((await shared()).status).toBe(404);
    expect((await shared('short')).status).toBe(422);
  });

  it('works without logging in', async () => {
    stub();
    expect((await shared()).status).toBe(200);
  });

  it('never leaks subscribers, job ids, the share token or the address to a stranger', async () => {
    stub();
    const body = (await shared()).body[0];
    expect(body.subscribers).toBeUndefined();
    expect(body.pendingNotificationJobId).toBeUndefined();
    expect(body.shareToken).toBeUndefined();
    expect(body.visibility).toBeUndefined();
    expect(body.address).toBeUndefined();
    expect(body.addressHidden).toBe(true);
  });

  it('shows the address once the viewer has claimed an item (as a user)', async () => {
    const list = mkList();
    list.items[0].claimedUser = { _id: viewerId };
    stub([list]);
    vi.spyOn(User, 'find').mockReturnValue(fakeQuery([{ _id: viewerId, name: 'viewer' }]));
    const body = (await shared().set(bearer(viewerId))).body[0];
    expect(body.address).toBe('1 Secret St');
    expect(body.items[0].claimedByMe).toBe(true);
  });

  it('shows the address to a guest holding a claim, but not to other guests', async () => {
    const { hashGuestToken } = await import('../src/authentication/claimer.js');
    const make = () => mkList({ items: [{ _id: oid(), name: 'thing', guestClaim: { tokenHash: hashGuestToken(GUEST), name: 'Bob' } }] });
    stub([make()]);
    const mine = (await shared().set('X-Guest-Token', GUEST)).body[0];
    expect(mine.address).toBe('1 Secret St');
    expect(mine.items[0].claimedByMe).toBe(true);
    expect(mine.items[0].guestClaim).toBeUndefined();

    vi.restoreAllMocks();
    stub([make()]);
    const other = (await shared().set('X-Guest-Token', 'h'.repeat(40))).body[0];
    expect(other.address).toBeUndefined();
    expect(other.items[0].claimedByMe).toBe(false);
    expect(other.items[0].claimedUser).toBe(true);
  });

  it('names a guest claimer to logged-in viewers, without exposing the hash', async () => {
    stub([mkList({ items: [{ _id: oid(), name: 't', guestClaim: { tokenHash: 'h', name: 'Bob' } }] })]);
    const item = (await shared().set(bearer())).body[0].items[0];
    expect(item.claimedUser).toEqual({ name: 'Bob' });
    expect(JSON.stringify(item)).not.toMatch(/tokenHash/);
  });

  it('hides who claimed an item from the list owner, and never says whether it is claimed by them', async () => {
    stub();
    const body = (await shared().set(bearer(ownerId))).body[0];
    expect(body.address).toBe('1 Secret St');
    expect(body.shareToken).toBe(TOKEN);
    expect(body.items[0].claimedUser).toBeUndefined();
    expect(body.items[0].claimedUserMessage).toBeUndefined();
    expect(body.items[0].claimedByMe).toBeUndefined();
  });

  it('shows the claimer (looked up by name) to other logged-in users', async () => {
    const list = mkList();
    stub([list]);
    const users = vi.spyOn(User, 'find').mockReturnValue(fakeQuery([{ _id: viewerId, name: 'viewer' }]));
    const res = await shared().set(bearer(oid()));
    expect(res.body[0].items[0].claimedUser).toEqual({ _id: viewerId, name: 'viewer' });
    expect(users).toHaveBeenCalledWith({ _id: { $in: [viewerId] } }, { name: 1 });
  });

  it('does not look up claimer names for owners or anonymous visitors', async () => {
    const users = vi.spyOn(User, 'find');
    stub();
    await shared().set(bearer(ownerId));
    await shared();
    expect(users).not.toHaveBeenCalled();
  });

  it('only says "claimed" to anonymous visitors', async () => {
    stub();
    const item = (await shared()).body[0].items[0];
    expect(item.claimedUser).toBe(true);
    expect(item.claimedUserMessage).toBeUndefined();
  });

  it('reports whether the caller is subscribed without listing subscribers', async () => {
    stub();
    vi.spyOn(User, 'find').mockReturnValue(fakeQuery([]));
    expect((await shared().set(bearer(viewerId))).body[0].isSubscribed).toBe(true);
    expect((await shared().set(bearer(oid()))).body[0].isSubscribed).toBe(false);
  });

  it('does not crash on a list whose owner account was deleted', async () => {
    stub([mkList({ owner: null })]);
    vi.spyOn(User, 'find').mockReturnValue(fakeQuery([]));
    expect((await shared().set(bearer())).status).toBe(200);
  });

  it('records a view engagement', async () => {
    const find = vi.spyOn(List, 'find').mockReturnValue(fakeQuery([mkList()]));
    vi.spyOn(User, 'find').mockReturnValue(fakeQuery([]));
    const view = vi.spyOn(engagementCreate, 'viewList').mockResolvedValue();
    await shared().set(bearer(viewerId));
    expect(find).toHaveBeenCalled();
    expect(view).toHaveBeenCalledTimes(1);
  });
});

describe('GET /wishlist/:id (owner only)', () => {
  it('requires auth: a list id alone grants nothing', async () => {
    const find = vi.spyOn(List, 'find');
    expect((await request(app).get(`/api/wishlist/${oid()}`)).status).toBe(401);
    expect(find).not.toHaveBeenCalled();
  });

  it("only looks in the caller's own lists", async () => {
    const id = oid();
    const uid = oid();
    const find = vi.spyOn(List, 'find').mockReturnValue(fakeQuery([{ _id: id, owner: { _id: uid }, items: [], shareToken: TOKEN }]));
    const res = await request(app).get(`/api/wishlist/${id}`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(res.body[0].shareToken).toBe(TOKEN);
    expect(find).toHaveBeenCalledWith({ owner: uid, _id: id });
  });

  it("404s for a list that isn't theirs (or is missing)", async () => {
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([]));
    expect((await request(app).get(`/api/wishlist/${oid()}`).set(bearer())).status).toBe(404);
  });

  it('is gone: no unauthenticated existence check', async () => {
    expect((await request(app).get(`/api/wishlist/${oid()}/exists`)).status).toBe(404);
  });
});

describe('POST /wishlist/query', () => {
  it('always filters by the caller, ignoring any requested owner', async () => {
    const find = vi.spyOn(List, 'find').mockReturnValue(fakeQuery([]));
    const me = oid();
    const res = await request(app).post('/api/wishlist/query').set(bearer(me)).send({ owner: oid() });
    expect(res.status).toBe(200);
    expect(find).toHaveBeenCalledWith({ owner: me });
  });

  it('requires auth and only accepts whitelisted sort keys', async () => {
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([]));
    expect((await request(app).post('/api/wishlist/query').send({})).status).toBe(401);
    expect((await request(app).post('/api/wishlist/query').set(bearer()).send({ sort: '-name' })).status).toBe(200);
    expect((await request(app).post('/api/wishlist/query').set(bearer()).send({ sort: { $where: 'x' } })).status).toBe(422);
    expect((await request(app).get('/api/wishlist/not-an-id').set(bearer())).status).toBe(422);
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

  it('lists start private with no share link', () => {
    const list = mk(oid());
    expect(list.visibility).toBe('private');
    expect(list.shareToken).toBeUndefined();
  });

  it('turning on link sharing creates an unguessable token, and turning it off keeps it inert', async () => {
    const uid = oid();
    const list = mk(uid);
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    stubSave();
    vi.spyOn(notificationService, 'listUpdated').mockResolvedValue();
    const on = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid)).send({ visibility: 'link' });
    expect(on.body.visibility).toBe('link');
    expect(on.body.shareToken).toMatch(/^[A-Za-z0-9_-]{24}$/);
    const token = on.body.shareToken;

    const off = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid)).send({ visibility: 'private' });
    expect(off.body.visibility).toBe('private');
    const again = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid)).send({ visibility: 'link' });
    expect(again.body.shareToken).toBe(token); // same link comes back unless regenerated

    const regen = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid)).send({ regenerateShareToken: true });
    expect(regen.body.shareToken).not.toBe(token);
  });

  it('rejects an unknown visibility and never returns subscribers or job ids', async () => {
    const uid = oid();
    const list = mk(uid);
    list.subscribers.push({ userId: oid() });
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    stubSave();
    vi.spyOn(notificationService, 'listUpdated').mockResolvedValue();
    expect((await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid)).send({ visibility: 'public' })).status).toBe(422);
    const res = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid)).send({ name: 'new' });
    expect(res.body.subscribers).toBeUndefined();
    expect(res.body.pendingNotificationJobId).toBeUndefined();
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

describe('clearing and validating list/item fields', () => {
  it('clears address and finishDate with empty values', async () => {
    stubSave();
    const uid = oid();
    const list = new List({ owner: uid, name: 'x', address: 'a long address', finishDate: new Date() });
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    const res = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer(uid)).send({ address: '', finishDate: '' });
    expect(res.status).toBe(200);
    expect(res.body.address).toBeNull();
    expect(res.body.finishDate).toBeNull();
  });

  it('rejects a garbage finishDate with 422 rather than 500', async () => {
    const res = await request(app).patch(`/api/wishlist/${oid()}`).set(bearer()).send({ finishDate: 'garbage' });
    expect(res.status).toBe(422);
  });

  it('lets an item link and description be cleared with empty strings', async () => {
    stubSave();
    const uid = oid();
    const item = new Item({ owner: uid, name: 'gift', link: 'https://a.com', description: 'desc' });
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    const res = await request(app).patch(`/api/wishlist/item/${oid()}`).set(bearer(uid)).send({ link: '', description: '' });
    expect(res.status).toBe(200);
    expect(res.body.link).toBeNull();
    expect(res.body.description).toBeNull();
  });
});
