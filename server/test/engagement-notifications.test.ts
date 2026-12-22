import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { buildApp, models, bearer, oid, stubSave, fakeQuery, quiet } from './helpers.js';
import mainConfig from '../config/main-app-config.js';
import * as queueService from '../src/queue/queue-service.js';
import * as emailService from '../src/emails/email-service.js';
import * as listService from '../src/wish-list/list-service.js';
import * as notificationService from '../src/notifications/notification-service.js';
import * as notificationEmail from '../src/notifications/notification-email-service.js';
import * as engagementCreate from '../src/engagement/list/create.js';
const app = buildApp();
const { List, Item, Engagement, Notification } = models;

afterEach(() => {
  vi.restoreAllMocks();
  mainConfig.sendingNotifications = false;
});

describe('GET /engagement/list', () => {
  it('requires auth', async () => {
    expect((await request(app).get('/api/engagement/list')).status).toBe(401);
  });

  it('returns [] when the user has no engagements', async () => {
    vi.spyOn(Engagement, 'aggregate').mockResolvedValue([]);
    const res = await request(app).get('/api/engagement/list').query({ limit: 5 }).set(bearer());
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('keeps engagement (recency) order and drops deleted lists', async () => {
    const [a, b, gone] = [oid(), oid(), oid()];
    vi.spyOn(Engagement, 'aggregate').mockResolvedValue([
      { _id: b, shareToken: 'tb', dateCreated: '2024-02-01T00:00:00.000Z' },
      { _id: gone, shareToken: 'tg', dateCreated: '2024-01-15T00:00:00.000Z' },
      { _id: a, shareToken: 'ta', dateCreated: '2024-01-01T00:00:00.000Z' }
    ]);
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([{ _id: a, name: 'A', shareToken: 'ta' }, { _id: b, name: 'B', shareToken: 'tb' }]));
    const res = await request(app).get('/api/engagement/list').query({ limit: 5 }).set(bearer());
    expect(res.body.map(l => l.name)).toEqual(['B', 'A']);
    expect(res.body[0].engagement.dateCreated).toBe('2024-02-01T00:00:00.000Z');
  });

  it('defaults the limit and rejects nonsense limits', async () => {
    const agg = vi.spyOn(Engagement, 'aggregate').mockResolvedValue([]);
    await request(app).get('/api/engagement/list').set(bearer());
    expect(agg.mock.calls[0][0].at(-1)).toEqual({ $limit: 20 });
    expect((await request(app).get('/api/engagement/list').query({ limit: 'abc' }).set(bearer())).status).toBe(422);
    expect((await request(app).get('/api/engagement/list').query({ limit: 100000 }).set(bearer())).status).toBe(422);
  });

  it('passes the limit and user to the pipeline', async () => {
    const uid = oid();
    const agg = vi.spyOn(Engagement, 'aggregate').mockResolvedValue([]);
    await request(app).get('/api/engagement/list').query({ limit: 7 }).set(bearer(uid));
    const pipeline = agg.mock.calls[0][0];
    expect(String(pipeline[0].$match.user)).toBe(uid);
    expect(pipeline.at(-1)).toEqual({ $limit: 7 });
  });
});

describe('GET /engagement/list token revocation', () => {
  it('drops lists whose share link was regenerated (or unknown) since the viewer opened them', async () => {
    const [a, b] = [oid(), oid()];
    vi.spyOn(Engagement, 'aggregate').mockResolvedValue([
      { _id: a, shareToken: 'old', dateCreated: '2024-02-01T00:00:00.000Z' },
      { _id: b, dateCreated: '2024-01-01T00:00:00.000Z' }
    ]);
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([{ _id: a, name: 'A', shareToken: 'new' }, { _id: b, name: 'B', shareToken: 'x' }]));
    const res = await request(app).get('/api/engagement/list').set(bearer());
    expect(res.body).toEqual([]);
  });
});

describe('GET /wishlist/shared/:token view history', () => {
  it('records the share token a visitor used, while still hiding it from them', async () => {
    const token = 'abcdefghijklmnop1234';
    vi.spyOn(List, 'find').mockReturnValue(fakeQuery([{ _id: oid(), owner: { _id: oid() }, items: [], shareToken: token }]));
    const save = stubSave();
    const res = await request(app).get(`/api/wishlist/shared/${token}`).set(bearer());
    expect(res.status).toBe(200);
    expect(res.body[0].shareToken).toBeUndefined();
    expect((save.mock.contexts[0] as any).shareToken).toBe(token);
  });
});

describe('engagement.viewList', () => {
  it('records a view by a non-owner', async () => {
    const save = stubSave();
    const uid = oid();
    await engagementCreate.viewList({ credentials: { _id: uid } }, { _id: oid(), owner: { _id: oid() } });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('never rejects, even if saving fails', async () => {
    quiet();
    vi.spyOn(Engagement.prototype, 'save').mockRejectedValue(new Error('db down'));
    await expect(engagementCreate.viewList({ credentials: { _id: oid() } }, { _id: oid(), owner: { _id: oid() } })).resolves.toBeUndefined();
  });

  it('ignores anonymous viewers and the owner', async () => {
    const save = stubSave();
    const uid = oid();
    await engagementCreate.viewList({}, { _id: oid(), owner: { _id: oid() } });
    await engagementCreate.viewList({ credentials: { _id: uid } }, { _id: oid(), owner: { _id: uid } });
    expect(save).not.toHaveBeenCalled();
  });
});

describe('notification-service', () => {
  const subscribedList = () => {
    const l = new List({ owner: oid() });
    l.addSubscriber(oid());
    return l;
  };
  beforeEach(() => { mainConfig.sendingNotifications = true; });

  it('does nothing when notifications are disabled', async () => {
    mainConfig.sendingNotifications = false;
    const save = stubSave();
    const q = vi.spyOn(queueService, 'listUpdated').mockResolvedValue();
    await notificationService.itemCreated(new Item({ name: 'x', owner: oid() }), subscribedList());
    expect(save).not.toHaveBeenCalled();
    expect(q).not.toHaveBeenCalled();
  });

  it('does nothing when the list has no subscribers', async () => {
    const save = stubSave();
    const q = vi.spyOn(queueService, 'listUpdated').mockResolvedValue();
    await notificationService.itemCreated(new Item({ name: 'x', owner: oid() }), new List({ owner: oid() }));
    expect(save).not.toHaveBeenCalled();
    expect(q).not.toHaveBeenCalled();
  });

  it('never rejects when the queue or database is down', async () => {
    quiet();
    vi.spyOn(Notification.prototype, 'save').mockRejectedValue(new Error('db down'));
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(subscribedList()));
    const list = subscribedList();
    const item = new Item({ name: 'x', owner: oid() });
    await expect(notificationService.itemCreated(item, list)).resolves.toBeUndefined();
    await expect(notificationService.itemDeleted(item.toObject(), list)).resolves.toBeUndefined();
    await expect(notificationService.itemUpdated(new Item({ name: 'n', owner: oid() }), { name: 'o' })).resolves.toBeUndefined();
    await expect(notificationService.listUpdated(list, { name: 'o' })).resolves.toBeUndefined();
  });

  it('itemCreated stores a notification and queues the list', async () => {
    const saved = [];
    vi.spyOn(Notification.prototype, 'save').mockImplementation(async function () { saved.push(this); return this; });
    const q = vi.spyOn(queueService, 'listUpdated').mockResolvedValue();
    const list = subscribedList();
    const item = new Item({ name: 'x', owner: oid() });
    await notificationService.itemCreated(item, list);
    expect(saved[0].type).toBe('item-created');
    expect(String(saved[0].data.itemId)).toBe(String(item._id));
    expect(q).toHaveBeenCalledWith(list._id);
  });

  it('itemDeleted stores the deleted item snapshot', async () => {
    const saved = [];
    vi.spyOn(Notification.prototype, 'save').mockImplementation(async function () { saved.push(this); return this; });
    vi.spyOn(queueService, 'listUpdated').mockResolvedValue();
    const item = new Item({ name: 'bye', owner: oid() }).toObject();
    await notificationService.itemDeleted(item, subscribedList());
    expect(saved[0].type).toBe('item-deleted');
    expect(saved[0].data.item.name).toBe('bye');
  });

  it('itemUpdated records only the changed fields with before/after', async () => {
    const saved = [];
    vi.spyOn(Notification.prototype, 'save').mockImplementation(async function () { saved.push(this); return this; });
    const q = vi.spyOn(queueService, 'listUpdated').mockResolvedValue();
    const list = subscribedList();
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(list));
    const item = new Item({ name: 'new', owner: oid(), description: 'same', link: 'https://b.com' });
    const before = { name: 'old', description: 'same', link: 'https://a.com' };
    await notificationService.itemUpdated(item, before);
    expect(saved[0].type).toBe('item-updated');
    expect(saved[0].data.diff).toEqual({
      name: { before: 'old', after: 'new' },
      link: { before: 'https://a.com', after: 'https://b.com' }
    });
    expect(q).toHaveBeenCalledWith(list._id);
  });

  it('itemUpdated is a no-op when nothing changed', async () => {
    const save = vi.spyOn(Notification.prototype, 'save').mockResolvedValue();
    vi.spyOn(List, 'findOne').mockReturnValue(fakeQuery(subscribedList()));
    const item = new Item({ name: 'same', owner: oid() });
    await notificationService.itemUpdated(item, { name: 'same' });
    expect(save).not.toHaveBeenCalled();
  });

  it('listUpdated does not treat an unchanged finishDate as a change', async () => {
    const save = vi.spyOn(Notification.prototype, 'save').mockResolvedValue();
    vi.spyOn(queueService, 'listUpdated').mockResolvedValue();
    const list = subscribedList();
    list.finishDate = new Date('2030-01-01T00:00:00.000Z');
    await notificationService.listUpdated(list, JSON.parse(JSON.stringify(list)));
    expect(save).not.toHaveBeenCalled();
  });
});

describe('notification-email-service', () => {
  const flush = () => new Promise(r => setTimeout(r, 0));

  function setup() {
    vi.spyOn(listService, 'getSubscriberEmails').mockResolvedValue(['s@x.com']);
    return vi.spyOn(emailService, 'sendEmail').mockResolvedValue();
  }
  const list = { _id: 'L1', visibility: 'link', shareToken: 'tok-L1', name: 'My list', owner: { name: 'Owner' }, finishDate: '2030-03-04T12:00:00.000Z' };

  it('formats list, item create/update/delete changes (creates first)', async () => {
    const send = setup();
    await notificationEmail.sendListChangedEmail({
      list,
      listNotification: { action: 'update', before: { finishDate: '2030-01-02T12:00:00.000Z', name: 'Old name' } },
      itemNotifications: [
        { action: 'delete', item: { name: 'gone' } },
        { action: 'update', item: { name: 'upd', description: 'n' }, before: { description: 'o' } },
        { action: 'create', item: { name: 'fresh', description: 'desc', link: 'https://x.com', icon: 'ignored' } }
      ]
    });
    await flush();
    expect(send).toHaveBeenCalledTimes(1);
    const [to, subject, template, data] = send.mock.calls[0];
    expect(to).toEqual(['s@x.com']);
    expect(subject).toBeNull();
    expect(template).toBe(emailService.templateIds.listUpdate);
    expect(data.listOwnerName).toBe('Owner');
    expect(data.listName).toBe('My list');
    expect(data.listUrl).toBe(mainConfig.clientUrl + '/l/tok-L1');
    expect(data.listChanges).toEqual([
      { key: 'finishDate', before: '01/02/2030', after: '03/04/2030' },
      { key: 'name', before: 'Old name', after: 'My list' }
    ]);
    expect(data.itemChanges.map(c => c.action)).toEqual(['CREATED', 'UPDATED', 'DELETED']);
    expect(data.itemChanges[0].updates).toEqual([
      { key: 'description', before: '', after: 'desc' },
      { key: 'link', before: '', after: 'https://x.com' }
    ]);
    expect(data.itemChanges[1].updates).toEqual([{ key: 'description', before: 'o', after: 'n' }]);
    expect(data.itemChanges[2]).toEqual({ action: 'DELETED', name: 'gone' });
  });

  it('truncates long links to 50 chars plus an ellipsis', async () => {
    const send = setup();
    const long = 'https://example.com/' + 'a'.repeat(80);
    await notificationEmail.sendListChangedEmail({
      list, listNotification: null,
      itemNotifications: [{ action: 'create', item: { name: 'n', link: long } }]
    });
    await flush();
    const after = send.mock.calls[0][3].itemChanges[0].updates[0].after;
    expect(after).toBe(long.substring(0, 50) + '...');
  });
});

