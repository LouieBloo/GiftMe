import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { models, oid, fakeQuery, quiet } from './helpers.js';

// BullMQ would connect to Redis; replace it with in-memory fakes.
const fakes = vi.hoisted(() => ({ queues: [], workers: [] }));
vi.mock('bullmq', () => {
  class Queue {
    constructor(name, opts) { this.name = name; this.opts = opts; this.jobs = new Map(); this.n = 0; fakes.queues.push(this); }
    on() {}
    async add(name, data, opts) { const job = { id: String(++this.n), name, data, opts, remove: vi.fn(async () => this.jobs.delete(job.id)) }; this.jobs.set(job.id, job); return job; }
    async getJob(id) { return this.jobs.get(id) ?? null; }
    async close() {}
  }
  class Worker {
    constructor(name, processor, opts) { this.name = name; this.processor = processor; this.opts = opts; fakes.workers.push(this); }
    on() {}
    async close() {}
  }
  return { Queue, Worker };
});

vi.mock('ioredis', () => ({
  Redis: class { constructor(opts) { this.opts = opts; } on() {} async quit() {} }
}));

const mainConfig = (await import('../config/main-app-config.js')).default;
const queueService = await import('../src/queue/queue-service.js');
const parser = await import('../src/notifications/notification-parser.js');
const emailer = await import('../src/notifications/notification-email-service.js');
const { List, Notification } = models;

beforeEach(() => { mainConfig.redis.queuePrependName = 'TEST'; });
afterEach(async () => {
  vi.restoreAllMocks();
  mainConfig.sendingNotifications = false;
  await queueService.closeQueue();
  fakes.queues.length = 0;
  fakes.workers.length = 0;
});

describe('listUpdated (debounce)', () => {
  it('schedules a delayed job and remembers its id on the list', async () => {
    const listId = oid();
    vi.spyOn(List, 'findById').mockReturnValue(fakeQuery(new List({ _id: listId, owner: oid() })));
    const update = vi.spyOn(List, 'updateOne').mockResolvedValue({});
    await queueService.listUpdated(listId);
    const [q] = fakes.queues;
    expect(q.name).toBe('notificationTEST');
    expect([...q.jobs.values()][0]).toMatchObject({ data: { listId }, opts: { delay: queueService.DELAY_MS } });
    expect(update).toHaveBeenCalledWith({ _id: listId }, { pendingNotificationJobId: '1' });
  });

  it('replaces the pending job instead of stacking another one', async () => {
    const listId = oid();
    const list = new List({ _id: listId, owner: oid() });
    vi.spyOn(List, 'findById').mockImplementation(() => fakeQuery(list));
    vi.spyOn(List, 'updateOne').mockImplementation(async (_f, { pendingNotificationJobId }) => { list.pendingNotificationJobId = pendingNotificationJobId; });
    await queueService.listUpdated(listId);
    await queueService.listUpdated(listId);
    await queueService.listUpdated(listId);
    expect(fakes.queues[0].jobs.size).toBe(1);
    expect(list.pendingNotificationJobId).toBe('3');
  });

  it('does nothing for a list that no longer exists', async () => {
    vi.spyOn(List, 'findById').mockReturnValue(fakeQuery(null));
    await queueService.listUpdated(oid());
    expect(fakes.queues[0]?.jobs.size ?? 0).toBe(0);
  });
});

describe('processJob', () => {
  it('summarises the notifications, emails the subscribers, and deletes only what it reported', async () => {
    const list = new List({ owner: oid() });
    list.pendingNotificationJobId = '5';
    vi.spyOn(List, 'findById').mockReturnValue(fakeQuery(list));
    const save = vi.spyOn(List.prototype, 'save').mockResolvedValue();
    const ids = [oid(), oid()];
    vi.spyOn(parser, 'parseNotifications').mockResolvedValue({ summary: { list }, notificationIds: ids });
    const send = vi.spyOn(emailer, 'sendListChangedEmail').mockResolvedValue();
    const del = vi.spyOn(Notification, 'deleteMany').mockResolvedValue({});

    expect(await queueService.processJob({ id: '5', data: { listId: String(list._id) } })).toBe(true);
    expect(list.pendingNotificationJobId).toBeNull();
    expect(save).toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith({ list });
    expect(del).toHaveBeenCalledWith({ _id: { $in: ids } });
  });

  it('keeps the notifications if the email fails so a retry can still report them', async () => {
    const list = new List({ owner: oid() });
    vi.spyOn(List, 'findById').mockReturnValue(fakeQuery(list));
    vi.spyOn(List.prototype, 'save').mockResolvedValue();
    vi.spyOn(parser, 'parseNotifications').mockResolvedValue({ summary: {}, notificationIds: [oid()] });
    vi.spyOn(emailer, 'sendListChangedEmail').mockRejectedValue(new Error('sendgrid down'));
    const del = vi.spyOn(Notification, 'deleteMany').mockResolvedValue({});
    await expect(queueService.processJob({ id: '1', data: { listId: oid() } })).rejects.toThrow('sendgrid down');
    expect(del).not.toHaveBeenCalled();
  });

  it('ignores jobs for deleted lists', async () => {
    vi.spyOn(List, 'findById').mockReturnValue(fakeQuery(null));
    const send = vi.spyOn(emailer, 'sendListChangedEmail');
    expect(await queueService.processJob({ id: '1', data: { listId: oid() } })).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('startWorker', () => {
  it('does nothing while notifications are disabled', () => {
    quiet();
    queueService.startWorker();
    expect(fakes.workers).toHaveLength(0);
  });

  it('starts a single worker when enabled', () => {
    mainConfig.sendingNotifications = true;
    queueService.startWorker();
    queueService.startWorker();
    expect(fakes.workers).toHaveLength(1);
    expect(fakes.workers[0].name).toBe('notificationTEST');
    expect(fakes.workers[0].processor).toBe(queueService.processJob);
  });
});
