import mongoose from 'mongoose';
import List from '../../../models/wishlist.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';

export const validation = [mongoId('id', 'Id must be a valid id')];

export async function handler(req) {
  const list = await List.findOne({ _id: req.validParams.id });
  if (!list) {
    throw fail(400, 'Target list not found');
  }

  list.addSubscriber(req.credentials._id);
  await list.save();

  return { status: 201, response: list };
}

/** Subscribes a user to whichever list contains the item. Never throws (used fire-and-forget). */
export async function subscribeFromItemId(itemId, userId) {
  try {
    const list = await List.findOne({ items: new mongoose.Types.ObjectId(String(itemId)) });
    if (!list) return;
    list.addSubscriber(userId);
    await list.save();
  } catch (err) {
    console.error('error subscribeFromItem:', err);
  }
}

export default { validation, handler };
