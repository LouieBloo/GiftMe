import Item from '../../../models/wishlist-item.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';

export const validation = [mongoId('id', 'Invalid Item Id')];

export async function handler(req) {
  const item = await Item.findById(req.validParams.id);
  if (!item) {
    throw fail(404, 'Target item not found');
  }

  // only the person who claimed it can release it
  if (!item.claimedUser?._id || String(item.claimedUser._id) !== String(req.credentials._id)) {
    throw fail(403, "Cannot un-claim something you haven't claimed");
  }

  item.unClaim();
  await item.save();

  return { status: 200, response: item };
}

export default { validation, handler };
