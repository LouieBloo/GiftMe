import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { buildApp, models, bearer, oid, stubSave, fakeQuery } from './helpers.js';
import * as notificationService from '../src/notifications/notification-service.js';
import * as addSubscriber from '../src/wish-list/list/subscribers/add-subscriber.js';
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
    const res = await request(app).post('/api/wishlist/item').set(bearer(uid))
      .send({ listId: oid(), name: 'Socks', link: 'https://example.com/socks', description: 'warm', icon: 'favorite' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Socks', link: 'https://example.com/socks', description: 'warm', icon: 'favorite', owner: uid });
    expect(list.items.map(String)).toEqual([res.body._id, existing]);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('422s on an icon that is not whitelisted', async () => {
    const res = await request(app).post('/api/wishlist/item').set(bearer())
      .send({ listId: oid(), name: 'Socks', icon: 'not_an_icon' });
    expect(res.status).toBe(422);
    expect(res.body.error.icon.msg).toBe('Invalid Icon');
  });

  it('404s when the list is not owned by the caller', async () => {
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(null));
    const res = await request(app).post('/api/wishlist/item').set(bearer()).send({ listId: oid(), name: 'Socks' });
    expect(res.status).toBe(404);
  });

  it('422s on invalid link / short name', async () => {
    const res = await request(app).post('/api/wishlist/item').set(bearer()).send({ listId: oid(), name: 'x', link: 'not a url' });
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
    const res = await request(app).patch(`/api/wishlist/item/${oid()}`).set(bearer(uid))
      .send({ name: 'new', link: 'https://new.com', description: 'new desc', icon: 'pets' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'new', link: 'https://new.com', description: 'new desc', icon: 'pets' });
    expect(res.body.claimedUser).toBeUndefined();
    expect(notify.mock.calls[0][1].name).toBe('old');
  });

  it('leaves omitted fields unchanged and clears explicit nulls', async () => {
    const uid = oid();
    const item = new Item({ name: 'old', owner: uid, description: 'd', link: 'https://old.com' });
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    vi.spyOn(notificationService, 'itemUpdated').mockResolvedValue();
    const res = await request(app).patch(`/api/wishlist/item/${oid()}`).set(bearer(uid)).send({ name: 'new', description: null });
    expect(res.body.link).toBe('https://old.com');
    expect(res.body.description).toBeNull();
  });

  it('only changes items owned by the caller', async () => {
    const find = vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(null));
    const uid = oid();
    const id = oid();
    const res = await request(app).patch(`/api/wishlist/item/${id}`).set(bearer(uid)).send({ name: 'new' });
    expect(res.status).toBe(404);
    expect(find).toHaveBeenCalledWith({ owner: uid, _id: id });
  });

  it('400s when no updatable field is provided', async () => {
    const res = await request(app).patch(`/api/wishlist/item/${oid()}`).set(bearer()).send({});
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Need something to update!');
  });

  it('accepts a description-only update', async () => {
    const uid = oid();
    const item = new Item({ name: 'old', owner: uid });
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    vi.spyOn(notificationService, 'itemUpdated').mockResolvedValue();
    const res = await request(app).patch(`/api/wishlist/item/${oid()}`).set(bearer(uid)).send({ description: 'only' });
    expect(res.status).toBe(200);
    expect(res.body.description).toBe('only');
    expect(res.body.name).toBe('old');
  });
});

describe('DELETE /wishlist/item/:id', () => {
  it('pulls the item from its list, deletes it, and notifies', async () => {
    const uid = oid();
    const itemId = oid();
    const list = new List({ owner: uid });
    list.items.push(itemId);
    const item = new Item({ _id: itemId, name: 'x', owner: uid });
    const findItem = vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    const del = vi.spyOn(Item, 'deleteOne').mockReturnValue(fakeQuery({}));
    stubSave();
    const notify = vi.spyOn(notificationService, 'itemDeleted').mockResolvedValue();
    const res = await request(app).delete(`/api/wishlist/item/${itemId}`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(findItem).toHaveBeenCalledWith({ _id: itemId, owner: uid });
    expect(list.items).toHaveLength(0);
    expect(del).toHaveBeenCalledWith({ _id: itemId, owner: uid });
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("refuses to touch someone else's item (and leaves their list alone)", async () => {
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(null)); // not found for this owner
    const listFind = vi.spyOn(List, 'findOne');
    const del = vi.spyOn(Item, 'deleteOne');
    const res = await request(app).delete(`/api/wishlist/item/${oid()}`).set(bearer());
    expect(res.status).toBe(404);
    expect(listFind).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('copes with an orphaned item that is on no list', async () => {
    const uid = oid();
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(new Item({ name: 'x', owner: uid })));
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(null));
    vi.spyOn(Item, 'deleteOne').mockReturnValue(fakeQuery({}));
    const res = await request(app).delete(`/api/wishlist/item/${oid()}`).set(bearer(uid));
    expect(res.status).toBe(200);
  });
});

describe('claiming', () => {
  const unclaimedItem = (owner) => new Item({ name: 'x', owner });

  it('claims atomically and subscribes the claimer to the list', async () => {
    const uid = oid();
    const item = unclaimedItem(oid());
    vi.spyOn(Item, 'findById').mockReturnValue(fakeQuery(item));
    const update = vi.spyOn(Item, 'findOneAndUpdate').mockReturnValue(fakeQuery(item));
    const sub = vi.spyOn(addSubscriber, 'subscribeFromItemId').mockResolvedValue();
    const id = oid();
    const res = await request(app).patch(`/api/wishlist/item/${id}/claim`).set(bearer(uid)).send({});
    expect(res.status).toBe(200);
    const [filter, change] = update.mock.calls[0];
    expect(filter).toEqual({ _id: id, 'claimedUser._id': { $exists: false } }); // only matches while unclaimed
    expect(change.$set['claimedUser._id']).toBe(uid);
    expect(sub).toHaveBeenCalledWith(item._id, uid);
  });

  it('405s when claiming your own item', async () => {
    const uid = oid();
    vi.spyOn(Item, 'findById').mockReturnValue(fakeQuery(unclaimedItem(uid)));
    const update = vi.spyOn(Item, 'findOneAndUpdate');
    const res = await request(app).patch(`/api/wishlist/item/${oid()}/claim`).set(bearer(uid)).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('You own this item!');
    expect(update).not.toHaveBeenCalled();
  });

  it('405s when someone else claimed it first (the atomic update matched nothing)', async () => {
    vi.spyOn(Item, 'findById').mockReturnValue(fakeQuery(unclaimedItem(oid())));
    vi.spyOn(Item, 'findOneAndUpdate').mockReturnValue(fakeQuery(null));
    const res = await request(app).patch(`/api/wishlist/item/${oid()}/claim`).set(bearer()).send({});
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Item is already claimed');
  });

  it('force skips the already-claimed check and resets the purchase', async () => {
    const item = unclaimedItem(oid());
    vi.spyOn(Item, 'findById').mockReturnValue(fakeQuery(item));
    const update = vi.spyOn(Item, 'findOneAndUpdate').mockReturnValue(fakeQuery(item));
    vi.spyOn(addSubscriber, 'subscribeFromItemId').mockResolvedValue();
    const id = oid();
    const res = await request(app).patch(`/api/wishlist/item/${id}/claim`).set(bearer()).send({ force: true });
    expect(res.status).toBe(200);
    const [filter, change] = update.mock.calls[0];
    expect(filter).toEqual({ _id: id });
    expect(change.$unset).toEqual({ purchased: '' });
  });

  it('404s when the item does not exist', async () => {
    vi.spyOn(Item, 'findById').mockReturnValue(fakeQuery(null));
    const res = await request(app).patch(`/api/wishlist/item/${oid()}/claim`).set(bearer()).send({});
    expect(res.status).toBe(404);
  });

  it('unclaim clears the claim for the claimer only', async () => {
    const uid = oid();
    const item = unclaimedItem(oid());
    item.claim(uid);
    vi.spyOn(Item, 'findById').mockReturnValue(fakeQuery(item));
    stubSave();
    const other = await request(app).patch(`/api/wishlist/item/${oid()}/unclaim`).set(bearer(oid()));
    expect(other.status).toBe(403);
    const res = await request(app).patch(`/api/wishlist/item/${oid()}/unclaim`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(item.claimedUser._id).toBeUndefined();
  });

  it('unclaim of an unclaimed item is 403', async () => {
    vi.spyOn(Item, 'findById').mockReturnValue(fakeQuery(unclaimedItem(oid())));
    const res = await request(app).patch(`/api/wishlist/item/${oid()}/unclaim`).set(bearer());
    expect(res.status).toBe(403);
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
    const res = await request(app).patch(`/api/wishlist/item/${id}/purchase`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(item.purchased.datePurchased).toBeInstanceOf(Date);
    expect(find).toHaveBeenCalledWith({ _id: id, 'claimedUser._id': uid });
  });

  it('purchase 404s when nothing matches', async () => {
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(null));
    expect((await request(app).patch(`/api/wishlist/item/${oid()}/purchase`).set(bearer())).status).toBe(404);
  });

  it('unpurchase clears the purchase', async () => {
    const uid = oid();
    const item = new Item({ name: 'x', owner: oid() });
    item.claim(uid); item.purchase();
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(item));
    stubSave();
    const res = await request(app).patch(`/api/wishlist/item/${oid()}/unpurchase`).set(bearer(uid));
    expect(res.status).toBe(200);
    expect(item.purchased?.datePurchased).toBeUndefined();
  });

  it('unpurchase 404s when nothing matches', async () => {
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(null));
    expect((await request(app).patch(`/api/wishlist/item/${oid()}/unpurchase`).set(bearer())).status).toBe(404);
  });
});

describe('GET /wishlist/item/claimed', () => {
  it('aggregates items claimed by the caller', async () => {
    const agg = vi.spyOn(Item, 'aggregate').mockResolvedValue([{ name: 'x' }]);
    const uid = oid();
    const res = await request(app).get('/api/wishlist/item/claimed').set(bearer(uid));
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ name: 'x' }]);
    expect(String(agg.mock.calls[0][0][0].$match['claimedUser._id'])).toBe(uid);
  });
});
