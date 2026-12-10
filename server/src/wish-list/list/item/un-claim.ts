import Item from '../../../models/wishlist-item.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';
import { requireClaimer, ownClaimFilter } from '../../../authentication/claimer.js';

export const validation = [mongoId('id', 'Invalid Item Id')];

export async function handler(req) {
  const claimer = requireClaimer(req);
  const item = await Item.findById(req.validParams.id);
  if (!item) {
    throw fail(404, 'Target item not found');
  }

  // only the person who claimed it can release it
  if (!await Item.exists({ _id: item._id, ...ownClaimFilter(claimer) })) {
    throw fail(403, "Cannot un-claim something you haven't claimed");
  }

  item.unClaim();
  await item.save();

  return { status: 200, response: { _id: item._id, claimedByMe: false } };
}

export default { validation, handler };
