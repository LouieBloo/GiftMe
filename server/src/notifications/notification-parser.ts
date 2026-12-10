import mongoose from 'mongoose';
import Notification from '../models/notification.js';
import Item from '../models/wishlist-item.js';

const { ObjectId } = mongoose.Types;

/**
 * Collapses every pending notification of a list into one summary:
 *
 *   {
 *     list,
 *     listNotification: { action: 'update', before: { name: 'old name' } },
 *     itemNotifications: [ { action: 'create' | 'update' | 'delete', item, before? } ]
 *   }
 *
 * `before` holds what a field used to be, `item`/`list` hold the current state. Returns the summary
 * plus the ids of the notifications it consumed (so only those get deleted afterwards).
 */
export async function parseNotifications(list) {
  const notifications = await Notification.find({ 'data.listId': new ObjectId(String(list._id)) })
    .sort({ dateCreated: 1 }); // oldest first keeps the folding logic simple

  const itemNotifications = await parseItemNotifications(
    notifications.filter(n => ['item-created', 'item-updated', 'item-deleted'].includes(n.type))
  );
  const listNotification = parseListNotifications(notifications.filter(n => n.type === 'list-updated'));

  return {
    summary: { list, listNotification, itemNotifications },
    notificationIds: notifications.map(n => n._id)
  };
}

export function parseListNotifications(notifications) {
  const result = { action: 'update', before: {} };
  for (const notification of notifications) {
    // the oldest "before" of each field is what the subscriber last saw, so only set it once
    for (const key in notification.data.diff) {
      if (!(key in result.before)) {
        result.before[key] = notification.data.diff[key].before;
      }
    }
  }
  return result;
}

export async function parseItemNotifications(notifications) {
  const grouped = new Map();
  for (const notification of notifications) {
    const key = String(notification.data.itemId);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(notification);
  }

  let parsed = [];
  for (const [itemId, group] of grouped) {
    const item = await Item.findOne({ _id: new ObjectId(itemId) });
    for (const notification of group) {
      if (notification.type === 'item-created') {
        parseItemCreated(parsed, item);
      } else if (notification.type === 'item-updated') {
        parseItemUpdated(parsed, item, notification);
      } else if (notification.type === 'item-deleted') {
        parsed = parseItemDeleted(parsed, notification);
      }
    }
  }
  return parsed;
}

function parseItemCreated(parsed, item) {
  if (!item || parsed.some(p => String(p.item._id) === String(item._id))) return;
  parsed.push({ action: 'create', item });
}

// Returns a new array (filter breaks the reference the caller holds).
function parseItemDeleted(parsed, notification) {
  const itemId = String(notification.data.itemId);
  const wasCreatedInThisBatch = parsed.some(p => p.action === 'create' && String(p.item._id) === itemId);

  // drop everything we knew about this item
  const remaining = parsed.filter(p => String(p.item._id) !== itemId);

  // an item that was added and removed within the same batch never existed as far as subscribers know
  if (!wasCreatedInThisBatch) {
    remaining.push({ action: 'delete', item: notification.data.item });
  }
  return remaining;
}

function parseItemUpdated(parsed, item, notification) {
  if (!item) return;

  const index = parsed.findIndex(p => String(p.item._id) === String(item._id));
  let before = {};
  if (index >= 0) {
    // a created item only needs to be announced as created, however often it was edited afterwards
    if (parsed[index].action === 'create') return;
    before = parsed[index].before;
  }

  for (const key in notification.data.diff) {
    // keep the oldest "before" per field: that's what the subscriber last saw
    if (!(key in before)) {
      before[key] = notification.data.diff[key].before;
    }
  }

  const entry = { action: 'update', item, before };
  if (index >= 0) parsed[index] = entry;
  else parsed.push(entry);
}
