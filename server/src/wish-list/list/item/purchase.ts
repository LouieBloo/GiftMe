import Item from '../../../models/wishlist-item.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';
import { requireClaimer, ownClaimFilter } from '../../../authentication/claimer.js';
import { claimedItemView } from './claimed-view.js';

export const validation = [mongoId('id', 'Invalid Item Id')];

export async function handler(req) {
  const item = await Item.findOne({ _id: req.validParams.id, ...ownClaimFilter(requireClaimer(req)) });
  if (!item) {
    throw fail(404, 'Target item not found or you have not claimed it');
  }
  if (item.purchased?.datePurchased) {
    throw fail(409, 'Item is already purchased');
  }

  item.purchase();
  await item.save();

  return { status: 200, response: claimedItemView(item, req.credentials) };
}

export default { validation, handler };
