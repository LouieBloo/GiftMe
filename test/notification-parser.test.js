import { describe, it, expect, afterEach, vi } from 'vitest';
import { models, oid, fakeQuery } from './helpers.js';
import { parseNotifications, parseListNotifications, parseItemNotifications } from '../src/notifications/notification-parser.js';

const { Item, Notification } = models;
afterEach(() => vi.restoreAllMocks());

const note = (type, data) => ({ _id: oid(), type, data });
const itemDoc = (id, fields = {}) => ({ _id: id, id, name: 'item', ...fields });

describe('parseListNotifications', () => {
  it('reports the oldest "before" per field (what the subscriber last saw)', () => {
    const result = parseListNotifications([
      note('list-updated', { diff: { name: { before: 'A', after: 'B' } } }),
      note('list-updated', { diff: { name: { before: 'B', after: 'C' }, address: { before: 'x', after: 'y' } } })
    ]);
    expect(result).toEqual({ action: 'update', before: { name: 'A', address: 'x' } });
  });

  it('is an empty update when there are none', () => {
    expect(parseListNotifications([])).toEqual({ action: 'update', before: {} });
  });
});

describe('parseItemNotifications', () => {
  it('announces a created item once, however often it was edited afterwards', async () => {
    const id = oid();
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(itemDoc(id, { name: 'final' })));
    const out = await parseItemNotifications([
      note('item-created', { itemId: id }),
      note('item-updated', { itemId: id, diff: { name: { before: 'first', after: 'final' } } })
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].action).toBe('create');
    expect(out[0].item.name).toBe('final');
  });

  it('does not announce the same created item twice', async () => {
    const id = oid();
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(itemDoc(id)));
    const out = await parseItemNotifications([note('item-created', { itemId: id }), note('item-created', { itemId: id })]);
    expect(out).toHaveLength(1);
  });

  it('folds several updates into one, keeping the oldest before per field', async () => {
    const id = oid();
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(itemDoc(id, { name: 'C', description: 'new' })));
    const out = await parseItemNotifications([
      note('item-updated', { itemId: id, diff: { name: { before: 'A', after: 'B' } } }),
      note('item-updated', { itemId: id, diff: { name: { before: 'B', after: 'C' }, description: { before: 'old', after: 'new' } } })
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ action: 'update', before: { name: 'A', description: 'old' } });
  });

  it('reports a deletion of a pre-existing item', async () => {
    const id = oid();
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(null)); // gone from the db
    const out = await parseItemNotifications([
      note('item-updated', { itemId: id, diff: { name: { before: 'A', after: 'B' } } }),
      note('item-deleted', { itemId: id, item: { _id: id, name: 'B' } })
    ]);
    expect(out).toEqual([{ action: 'delete', item: { _id: id, name: 'B' } }]);
  });

  it('says nothing about an item that was created and deleted within the same batch', async () => {
    const id = oid();
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(itemDoc(id)));
    const out = await parseItemNotifications([
      note('item-created', { itemId: id }),
      note('item-deleted', { itemId: id, item: { _id: id, name: 'item' } })
    ]);
    expect(out).toEqual([]);
  });

  it('keeps separate items separate', async () => {
    const [a, b] = [oid(), oid()];
    vi.spyOn(Item, 'findOne').mockImplementation(({ _id }) =>
      fakeQuery(itemDoc(String(_id), { name: String(_id) === a ? 'A' : 'B' })));
    const out = await parseItemNotifications([
      note('item-created', { itemId: a }),
      note('item-updated', { itemId: b, diff: { name: { before: 'old', after: 'B' } } })
    ]);
    expect(out.map(o => [o.action, o.item.name])).toEqual([['create', 'A'], ['update', 'B']]);
  });
});

describe('parseNotifications', () => {
  it('splits notifications by kind and returns the ids it consumed', async () => {
    const listId = oid();
    const itemId = oid();
    const n1 = note('list-updated', { listId, diff: { name: { before: 'A', after: 'B' } } });
    const n2 = note('item-created', { listId, itemId });
    const find = vi.spyOn(Notification, 'find').mockReturnValue(fakeQuery([n1, n2]));
    vi.spyOn(Item, 'findOne').mockReturnValue(fakeQuery(itemDoc(itemId)));

    const list = { _id: listId, name: 'B' };
    const { summary, notificationIds } = await parseNotifications(list);
    expect(String(find.mock.calls[0][0]['data.listId'])).toBe(listId);
    expect(summary.list).toBe(list);
    expect(summary.listNotification.before).toEqual({ name: 'A' });
    expect(summary.itemNotifications).toHaveLength(1);
    expect(notificationIds).toEqual([n1._id, n2._id]);
  });
});
