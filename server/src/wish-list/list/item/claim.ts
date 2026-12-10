import { check } from 'express-validator';
import Item from '../../../models/wishlist-item.js';
import List from '../../../models/wishlist.js';
import { fail } from '../../../lib/errors.js';
import { mongoId, text } from '../../../lib/validators.js';
import { requireClaimer } from '../../../authentication/claimer.js';
import { subscribeFromItemId } from '../subscribers/add-subscriber.js';
import { claimedItemView } from './claimed-view.js';

export const validation = [
  mongoId('id', 'Invalid Item Id'),
  check('force').trim().isBoolean().withMessage('Force is a boolean').optional(),
  text('guestName', 1, 40, 'Name must be 1-40 characters long').optional()
];

export async function handler(req) {
  const { id, guestName } = req.validParams;
  const force = req.validParams.force === 'true' || req.validParams.force === true;
  const claimer = requireClaimer(req);

  const item = await Item.findById(id);
  if (!item) {
    throw fail(404, 'Target item not found');
  }
  if (claimer.userId && String(item.owner) === claimer.userId) {
    throw fail(403, 'You own this item!');
  }

  // Items can only be claimed by people who can see their list (i.e. it is shared by link).
  const list = await List.findOne({ items: item._id }, { visibility: 1 }).lean();
  if (!list || list.visibility !== 'link') {
    throw fail(404, 'Target item not found');
  }

  // Claim atomically so two people clicking at once can't both win. Without `force`
  // the update only matches while nobody holds the item.
  const filter: Record<string, unknown> = { _id: id };
  if (!force) {
    filter['claimedUser._id'] = { $exists: false };
    filter['guestClaim.tokenHash'] = { $exists: false };
  }
  const update = claimer.userId
    ? { $set: { 'claimedUser._id': claimer.userId, dateClaimed: new Date() }, $unset: { purchased: '', guestClaim: '' } }
    : {
      $set: { guestClaim: { tokenHash: claimer.guestHash, ...(guestName ? { name: guestName } : {}) }, dateClaimed: new Date() },
      $unset: { purchased: '', claimedUser: '' }
    };
  const claimed = await Item.findOneAndUpdate(filter, update, { returnDocument: 'after' });
  if (!claimed) {
    throw fail(409, 'Item is already claimed');
  }

  // claiming an item subscribes a logged-in user to the list's updates (guests have no way to be notified)
  if (claimer.userId) subscribeFromItemId(claimed._id, claimer.userId);

  return { status: 200, response: claimedItemView(claimed, req.credentials) };
}

export default { validation, handler };
