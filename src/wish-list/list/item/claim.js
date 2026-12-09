import { check } from 'express-validator';
import Item from '../../../models/wishlist-item.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';
import { subscribeFromItemId } from '../subscribers/add-subscriber.js';

export const validation = [
  mongoId('id', 'Invalid Item Id'),
  check('force').trim().isBoolean().withMessage('Force is a boolean').optional()
];

export async function handler(req) {
  const { id } = req.validParams;
  const force = req.validParams.force === 'true' || req.validParams.force === true;
  const userId = req.credentials._id;

  const item = await Item.findById(id);
  if (!item) {
    throw fail(400, 'Target item not found');
  }
  if (String(item.owner) === String(userId)) {
    throw fail(405, 'You own this item!');
  }

  // Claim atomically so two people clicking at once can't both win. Without `force`
  // the update only matches while nobody holds the item.
  const filter = { _id: id };
  if (!force) filter['claimedUser._id'] = { $exists: false };
  const claimed = await Item.findOneAndUpdate(
    filter,
    { $set: { 'claimedUser._id': userId, dateClaimed: new Date() }, $unset: { purchased: '' } },
    { returnDocument: 'after' }
  );
  if (!claimed) {
    throw fail(405, 'Item is already claimed');
  }

  // claiming an item subscribes the user to the list's updates
  subscribeFromItemId(claimed._id, userId);

  return { status: 200, response: claimed };
}

export default { validation, handler };
