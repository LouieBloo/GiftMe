import List from '../../models/wishlist.js';
import { fail } from '../../lib/errors.js';
import { mongoId, text } from '../../lib/validators.js';
import * as notificationService from '../../notifications/notification-service.js';

export const validation = [
  mongoId('id', 'Id must be a valid id'),
  text('name', 2, 60, 'Name must be 2-60 characters long').optional(),
  text('address', 2, 256, 'Address must be 2-256 characters long').optional({ values: 'null' }),
  text('finishDate', 2, 256, 'Date must be 2-256 characters long').optional()
];

export async function handler(req) {
  const list = await List.findOne({ owner: req.credentials._id, _id: req.validParams.id });
  if (!list) {
    throw fail(400, 'Target List not found');
  }

  // keep a copy so notifications can diff before/after
  const before = JSON.parse(JSON.stringify(list));

  if (req.validParams.name) list.name = req.validParams.name;
  // no address = clear it (the client always sends the full form)
  list.address = req.validParams.address || null;
  if (req.validParams.finishDate) list.finishDate = req.validParams.finishDate;

  const updated = await list.save();
  notificationService.listUpdated(updated, before);

  return { status: 201, response: updated };
}

export default { validation, handler };
