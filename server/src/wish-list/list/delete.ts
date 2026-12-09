import List from '../../models/wishlist.js';
import Item from '../../models/wishlist-item.js';
import Engagement from '../../models/engagement.js';
import { fail } from '../../lib/errors.js';
import { mongoId } from '../../lib/validators.js';

export const validation = [mongoId('id', 'Id must be a valid id')];

export async function handler(req) {
  const { id } = req.validParams;
  const owner = req.credentials._id;

  const list = await List.findOne({ _id: id, owner });
  if (!list) throw fail(404, 'Target list not found');

  await Item.deleteMany({ owner, _id: { $in: list.items } });
  await Engagement.deleteMany({ list: list._id });
  await List.deleteOne({ _id: id, owner });

  return { status: 200, response: {} };
}

export default { validation, handler };
