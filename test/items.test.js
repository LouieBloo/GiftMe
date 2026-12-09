import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { buildApp, models, bearer, oid, require, stubSave, fakeQuery } from './helpers.js';

const notificationService = require('../src/notifications/notification-service');
const addSubscriber = require('../src/wish-list/list/subscribers/add-subscriber');
const app = buildApp();
const { List, Item } = models;

afterEach(() => vi.restoreAllMocks());

describe('POST /wishlist/item (add)', () => {
  it('adds an item to the front of an owned list and notifies', async () => {
    const uid = oid();
    const list = new List({ owner: uid });
    const existing = oid();
    list.items.push(existing);
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    stubSave();
    const notify = vi.spyOn(notificationService, 'itemCreated').mockResolvedValue();
    const res = await request(app).post('/wishlist/item').set(bearer(uid))
      .send({ listId: oid(), name: 'Socks', link: 'https://example.com/socks', description: 'warm', icon: 'favorite' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Socks', link: 'https://example.com/socks', description: 'warm', icon: 'favorite', owner: uid });
    expect(list.items.map(String)).toEqual([res.body._id, existing]);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('nulls an icon that is not whitelisted', async () => {
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(new List({ owner: oid() })));
    stubSave();
    vi.spyOn(notificationService, 'itemCreated').mockResolvedValue();
    const res = await request(app).post('/wishlist/item').set(bearer())
      .send({ listId: oid(), name: 'Socks', icon: 'not_an_icon' });
    expect(res.status).toBe(201);
    expect(res.body.icon).toBeNull();
  });

  it('400s when the list is not owned by the caller', async () => {
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(null));
    const res = await request(app).post('/wishlist/item').set(bearer()).send({ listId: oid(), name: 'Socks' });
    expect(res.status).toBe(400);
  });

  it('422s on invalid link / short name', async () => {
    const res = await request(app).post('/wishlist/item').set(bearer()).send({ listId: oid(), name: 'x', link: 'not a url' });
    expect(res.status).toBe(422);
    expect(res.body.error.name).toBeDefined();
    expect(res.body.error.link).toBeDefined();
  });
});

describe('PATCH /wishlist/item/:id (update)', () => {
  it('updates fields, notifies with the pre-update copy, and strips claimedUser', async () => {
    const uid = oid();
    const item = new Item({ name: 'old', owner: uid, description: 'old desc', link: 'https://old.com' });
    item.claim(oid());
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    const notify = vi.spyOn(notificationService, 'itemUpdated').mockResolvedValue();
    const res = await request(app).patch(`/wishlist/item/${oid()}`).set(bearer(uid))
      .send({ name: 'new', link: 'https://new.com', description: 'new desc', icon: 'pets' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'new', link: 'https://new.com', description: 'new desc', icon: 'pets' });
    expect(res.body.claimedUser).toBeUndefined();
    expect(notify.mock.calls[0][1].name).toBe('old');
  });

  it('resets link/description to null when omitted', async () => {
    const uid = oid();
    const item = new Item({ name: 'old', owner: uid, description: 'd', link: 'https://old.com' });
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    vi.spyOn(notificationService, 'itemUpdated').mockResolvedValue();
    const res = await request(app).patch(`/wishlist/item/${oid()}`).set(bearer(uid)).send({ name: 'new' });
    expect(res.body.link).toBeNull();
    expect(res.body.description).toBeNull();
  });

  it('400s when neither name nor link is provided', async () => {
    const res = await request(app).patch(`/wishlist/item/${oid()}`).set(bearer()).send({ description: 'only' });
    expect(res.status).toBe(400);
    expect(res.body).toBe('Need something to update!');
  });
});

describe('DELETE /wishlist/item/:id', () => {
  it('pulls the item from its list, deletes it, and notifies', async () => {
    const uid = oid();
    const itemId = oid();
    const list = new List({ owner: uid });
    list.items.push(itemId);
    const item = new Item({ _id: itemId, name: 'x', owner: uid });
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    const del = vi.spyOn(Item, 'deleteOne').mockReturnValue(fakeQuery({}));
    stubSave();
    const notify = vi.spyOn(notificationService, 'itemDeleted').mockResolvedValue();
    const res = await request(app).delete(`/wishlist/item/${itemId}`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(list.items).toHaveLength(0);
    expect(del).toHaveBeenCalledWith({ owner: uid, _id: itemId });
    expect(notify).toHaveBeenCalledTimes(1);
  });
});

describe('claiming', () => {
  const unclaimedItem = (owner) => new Item({ name: 'x', owner });

  it('claims an item and subscribes the claimer to the list', async () => {
    const uid = oid();
    const item = unclaimedItem(oid());
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    const sub = vi.spyOn(addSubscriber, 'subscribeFromItemId').mockResolvedValue();
    const res = await request(app).patch(`/wishlist/item/${oid()}/claim`).set(bearer(uid)).send({});
    expect(res.status).toBe(200);
    expect(item.claimedUser._id.toString()).toBe(uid);
    expect(sub).toHaveBeenCalledWith(item._id, uid);
  });

  it('405s when claiming your own item', async () => {
    const uid = oid();
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(unclaimedItem(uid)));
    const res = await request(app).patch(`/wishlist/item/${oid()}/claim`).set(bearer(uid)).send({});
    expect(res.status).toBe(405);
    expect(res.body).toBe('You own this item!');
  });

  it('405s when already claimed, unless forced', async () => {
    const item = unclaimedItem(oid());
    item.claim(oid());
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    vi.spyOn(addSubscriber, 'subscribeFromItemId').mockResolvedValue();
    const uid = oid();
    const denied = await request(app).patch(`/wishlist/item/${oid()}/claim`).set(bearer(uid)).send({});
    expect(denied.status).toBe(405);
    expect(denied.body).toBe('Item is already claimed');
    const forced = await request(app).patch(`/wishlist/item/${oid()}/claim`).set(bearer(uid)).send({ force: true });
    expect(forced.status).toBe(200);
    expect(item.claimedUser._id.toString()).toBe(uid);
  });

  it('400s when the item does not exist', async () => {
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(null));
    const res = await request(app).patch(`/wishlist/item/${oid()}/claim`).set(bearer()).send({});
    expect(res.status).toBe(400);
  });

  it('unclaim clears the claim for the claimer only', async () => {
    const uid = oid();
    const item = unclaimedItem(oid());
    item.claim(uid);
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    const other = await request(app).patch(`/wishlist/item/${oid()}/unclaim`).set(bearer(oid()));
    expect(other.status).toBe(405);
    const res = await request(app).patch(`/wishlist/item/${oid()}/unclaim`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(item.claimedUser._id).toBeUndefined();
  });
});

describe('purchasing', () => {
  it('purchase marks a claimed item purchased', async () => {
    const uid = oid();
    const item = new Item({ name: 'x', owner: oid() });
    item.claim(uid);
    const find = vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    const id = oid();
    const res = await request(app).patch(`/wishlist/item/${id}/purchase`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(item.purchased.datePurchased).toBeInstanceOf(Date);
    expect(find).toHaveBeenCalledWith({ _id: id, 'claimedUser._id': uid, purchased: { $eq: null } });
  });

  it('purchase 400s when nothing matches', async () => {
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(null));
    expect((await request(app).patch(`/wishlist/item/${oid()}/purchase`).set(bearer())).status).toBe(400);
  });

  it('unpurchase clears the purchase', async () => {
    const uid = oid();
    const item = new Item({ name: 'x', owner: oid() });
    item.claim(uid); item.purchase();
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    const res = await request(app).patch(`/wishlist/item/${oid()}/unpurchase`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(item.purchased?.datePurchased).toBeUndefined();
  });

  it('unpurchase 400s when nothing matches', async () => {
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(null));
    expect((await request(app).patch(`/wishlist/item/${oid()}/unpurchase`).set(bearer())).status).toBe(400);
  });
});

describe('GET /wishlist/item/claimed', () => {
  it('aggregates items claimed by the caller', async () => {
    const agg = vi.spyOn(Item, 'aggregate').mockResolvedValue([{ name: 'x' }]);
    const uid = oid();
    const res = await request(app).get('/wishlist/item/claimed').set(bearer(uid));
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ name: 'x' }]);
    expect(String(agg.mock.calls[0][0][0].$match['claimedUser._id'])).toBe(uid);
  });
});
