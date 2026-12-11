import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import mongoose from 'mongoose';
import mainConfig from '../../config/main-app-config.js';
import List from '../models/wishlist.js';
import Notification from '../models/notification.js';
import { parseNotifications } from '../notifications/notification-parser.js';
import { sendListChangedEmail } from '../notifications/notification-email-service.js';
import { logError } from '../lib/logger.js';

/** How long after the last change to a list its subscribers are emailed. */
export const DELAY_MS = 20 * 60 * 1000;

let queue: Queue | null = null;
let worker: Worker | null = null;
// BullMQ doesn't close clients it is handed, so we keep track of them
const clients: Redis[] = [];

const queueName = () => `notification${mainConfig.redis.queuePrependName}`;

// Under native ESM BullMQ can't load ioredis itself, so we hand it ready-made clients.
const connection = () => {
  const client = new Redis({
    host: mainConfig.redis.host,
    port: mainConfig.redis.port,
    password: mainConfig.redis.password,
    maxRetriesPerRequest: null // required by BullMQ workers
  });
  client.on('error', (err) => logError('queue', err, { context: { component: 'redis' } }));
  clients.push(client);
  return client;
};

function getQueue() {
  if (!queue) {
    queue = new Queue(queueName(), {
      connection: connection(),
      defaultJobOptions: { removeOnComplete: true, removeOnFail: true }
    });
    queue.on('error', (err) => logError('queue', err, { context: { component: 'queue' } }));
  }
  return queue;
}

/**
 * Debounces list-change emails: every change (re)schedules a single job DELAY_MS in the future for that
 * list, so a burst of edits yields one email.
 */
export async function listUpdated(listId: unknown) {
  const q = getQueue();

  const list = await List.findById(listId);
  if (!list) return;

  if (list.pendingNotificationJobId) {
    const pending = await q.getJob(list.pendingNotificationJobId);
    // an already-running job can't be removed; it will simply have been handled
    await pending?.remove().catch(() => {});
  }

  const job = await q.add('list-changed', { listId: String(listId) }, { delay: DELAY_MS });
  await List.updateOne({ _id: listId }, { pendingNotificationJobId: job.id });
}

/** Handles one popped job: summarise the list's pending notifications and email the subscribers. */
export async function processJob(job: { data: { listId: unknown } }) {
  const list = await List.findById(new mongoose.Types.ObjectId(String(job.data.listId)))
    .populate({ path: 'owner', select: 'name' });
  if (!list) return false; // list was deleted in the meantime

  // let listUpdated() know nothing is pending any more
  list.pendingNotificationJobId = null;
  await list.save();

  const { summary, notificationIds } = await parseNotifications(list);
  await sendListChangedEmail(summary);
  // only delete what we just reported; anything newer stays for the next job
  await Notification.deleteMany({ _id: { $in: notificationIds } });
  return true;
}

/** Starts consuming jobs (no-op unless SENDING_NOTIFICATIONS is on). */
export function startWorker() {
  if (!mainConfig.sendingNotifications || worker) return;
  worker = new Worker(queueName(), processJob, { connection: connection() });
  worker.on('failed', (job, err) => logError('queue', err, { context: { component: 'job', jobId: job?.id } }));
  worker.on('error', (err) => logError('queue', err, { context: { component: 'worker' } }));
}

export async function closeQueue() {
  await Promise.allSettled([worker?.close(), queue?.close()]);
  await Promise.allSettled(clients.splice(0).map(client => client.quit()));
  worker = null;
  queue = null;
}
