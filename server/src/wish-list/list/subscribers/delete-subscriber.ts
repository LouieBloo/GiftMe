import List from '../../../models/wishlist.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';
import { subscriptionState } from './respond.js';

export const validation = [mongoId('id', 'Id must be a valid id')];

export async function handler(req) {
  const list = await List.findOne({ _id: req.validParams.id, $or: [{ owner: req.credentials._id }, { visibility: 'link' }, { 'subscribers.userId': req.credentials._id }] });
  if (!list) {
    throw fail(404, 'Target list not found');
  }

  list.removeSubscriber(req.credentials._id);
  await list.save();

  return { status: 200, response: subscriptionState(list, req.credentials._id) };
}

export default { validation, handler };
