import mongoose from 'mongoose';
import List from '../models/wishlist.js';
import Notification from '../models/notification.js';
import mainConfig from '../../config/main-app-config.js';
import * as queueService from '../queue/queue-service.js';
import { logError } from '../lib/logger.js';

const { ObjectId } = mongoose.Types;

// Notifications are produced fire-and-forget from request handlers, so none of these functions
// may ever reject: a Redis/Mongo hiccup must not crash the process or fail the user's request.

const hasSubscribers = (list) => Boolean(list?.subscribers?.length);

async function record(type, data, listId) {
  const notification = new Notification();
  notification.type = type;
  notification.data = data;
  await notification.save();
  // (re)start the debounce timer for this list's email
  await queueService.listUpdated(listId);
}

/** When a wishlist item is created */
export async function itemCreated(item, list) {
  if (!mainConfig.sendingNotifications || !hasSubscribers(list)) return;
  try {
    await record('item-created', { itemId: new ObjectId(String(item._id)), listId: new ObjectId(String(list._id)) }, list._id);
  } catch (err) {
    logError('notification', err, { context: { type: 'item-created' } });
  }
}

/** When a wishlist item is deleted */
export async function itemDeleted(item, list) {
  if (!mainConfig.sendingNotifications || !hasSubscribers(list)) return;
  try {
    await record('item-deleted', { item, itemId: new ObjectId(String(item._id)), listId: new ObjectId(String(list._id)) }, list._id);
  } catch (err) {
    logError('notification', err, { context: { type: 'item-deleted' } });
  }
}

/** When a wishlist item is updated */
export async function itemUpdated(newItem, beforeItem) {
  if (!mainConfig.sendingNotifications) return;
  try {
    const list = await List.findOne({ items: new ObjectId(String(newItem._id)) });
    if (!list || !hasSubscribers(list)) return;

    const diff = diffItems(newItem, beforeItem);
    if (Object.keys(diff).length === 0) return;

    await record('item-updated', { itemId: new ObjectId(String(newItem._id)), listId: new ObjectId(String(list._id)), diff }, list._id);
  } catch (err) {
    logError('notification', err, { context: { type: 'item-updated' } });
  }
}

/** When a list itself is updated */
export async function listUpdated(newList, beforeList) {
  if (!mainConfig.sendingNotifications || !hasSubscribers(newList)) return;
  try {
    const diff = diffItems(newList, beforeList);
    if (Object.keys(diff).length === 0) return;

    await record('list-updated', { listId: new ObjectId(String(newList.id)), diff }, newList._id);
  } catch (err) {
    logError('notification', err, { context: { type: 'list-updated' } });
  }
}

// `address` is deliberately absent: subscribers must not learn it without claiming a gift.
const DIFF_KEYS = ['name', 'description', 'link', 'finishDate'];

/** The fields that differ between the new and previous version of an item/list. */
export function diffItems(newItem, beforeItem) {
  const diff = {};
  for (const key of DIFF_KEYS) {
    if (newItem[key] == beforeItem[key]) continue;
    // a Date and its JSON string form can't be compared directly
    if (key === 'finishDate' && JSON.parse(JSON.stringify(newItem[key])) === beforeItem[key]) continue;
    diff[key] = { before: beforeItem[key], after: newItem[key] };
  }
  return diff;
}
