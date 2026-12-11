import mongoose from 'mongoose';
import List from '../../../models/wishlist.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';
import { subscriptionState } from './respond.js';
import { logError } from '../../../lib/logger.js';

export const validation = [mongoId('id', 'Id must be a valid id')];

export async function handler(req) {
  const list = await List.findOne({ _id: req.validParams.id, $or: [{ owner: req.credentials._id }, { visibility: 'link' }] });
  if (!list) {
    throw fail(404, 'Target list not found');
  }

  list.addSubscriber(req.credentials._id);
  await list.save();

  return { status: 201, response: subscriptionState(list, req.credentials._id) };
}

/** Subscribes a user to whichever list contains the item. Never throws (used fire-and-forget). */
export async function subscribeFromItemId(itemId, userId) {
  try {
    const list = await List.findOne({ items: new mongoose.Types.ObjectId(String(itemId)) });
    if (!list) return;
    list.addSubscriber(userId);
    await list.save();
  } catch (err) {
    logError('subscription', err, { context: { action: 'subscribeFromItem', itemId: String(itemId) } });
  }
}

export default { validation, handler };
