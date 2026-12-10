import List from '../../../models/wishlist.js';
import Item from '../../../models/wishlist-item.js';
import { fail } from '../../../lib/errors.js';
import { mongoId } from '../../../lib/validators.js';
import * as notificationService from '../../../notifications/notification-service.js';

export const validation = [mongoId('id', 'Id must be a valid id')];

export async function handler(req) {
  const { id } = req.validParams;
  const owner = req.credentials._id;

  // only the item's owner may delete it
  const item = await Item.findOne({ _id: id, owner });
  if (!item) {
    throw fail(404, 'Target item not found');
  }
  const snapshot = item.toObject();

  const list = await List.findOne({ items: id });
  if (list) {
    (list.items as any).pull(item._id);
    await list.save();
  }

  await Item.deleteOne({ _id: id, owner });

  if (list) notificationService.itemDeleted(snapshot, list);

  return { status: 200, response: {} };
}

export default { validation, handler };
