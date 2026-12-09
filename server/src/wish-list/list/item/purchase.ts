import Item from '../../../models/wishlist-item.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';

export const validation = [mongoId('id', 'Invalid Item Id')];

export async function handler(req) {
  const item = await Item.findOne({
    _id: req.validParams.id,
    'claimedUser._id': req.credentials._id,
    purchased: { $eq: null }
  });
  if (!item) {
    throw fail(400, 'Target item not found or it is already purchased');
  }

  item.purchase();
  await item.save();

  return { status: 200, response: item };
}

export default { validation, handler };
