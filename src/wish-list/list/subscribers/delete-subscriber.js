import List from '../../../models/wishlist.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';

export const validation = [mongoId('id', 'Id must be a valid id')];

export async function handler(req) {
  const list = await List.findOne({ _id: req.validParams.id });
  if (!list) {
    throw fail(400, 'Target list not found');
  }

  list.removeSubscriber(req.credentials._id);
  await list.save();

  return { status: 200, response: list };
}

export default { validation, handler };
