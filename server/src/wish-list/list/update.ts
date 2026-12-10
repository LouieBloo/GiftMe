import List from '../../models/wishlist.js';
import { fail } from '../../lib/errors.js';
import { check } from 'express-validator';
import { mongoId, text } from '../../lib/validators.js';
import { newShareToken } from '../../lib/share-token.js';
import * as notificationService from '../../notifications/notification-service.js';

export const validation = [
  mongoId('id', 'Id must be a valid id'),
  text('name', 2, 60, 'Name must be 2-60 characters long').optional(),
  // empty or null clears the field
  text('address', 2, 256, 'Address must be 2-256 characters long').optional({ values: 'falsy' }),
  check('finishDate').isString().bail().isISO8601().withMessage('Date must be a valid ISO date').optional({ values: 'falsy' }),
  check('visibility').isString().bail().isIn(['private', 'link']).withMessage('Visibility must be private or link').optional(),
  check('regenerateShareToken').isBoolean().withMessage('regenerateShareToken is a boolean').optional()
];

export async function handler(req) {
  const list = await List.findOne({ owner: req.credentials._id, _id: req.validParams.id });
  if (!list) {
    throw fail(404, 'Target list not found');
  }

  // keep a copy so notifications can diff before/after
  const before = JSON.parse(JSON.stringify(list));

  if (req.validParams.name) list.name = req.validParams.name;
  // true PATCH: omitted = unchanged, null = clear
  if (req.body && 'address' in req.body) list.address = req.validParams.address || null;
  if (req.body && 'finishDate' in req.body) list.finishDate = req.validParams.finishDate || null;

  if (req.validParams.visibility) list.visibility = req.validParams.visibility;
  // a link exists as soon as sharing is on; regenerating revokes every link handed out before
  const regenerate = req.validParams.regenerateShareToken === true || req.validParams.regenerateShareToken === 'true';
  if (regenerate || (list.visibility === 'link' && !list.shareToken)) list.shareToken = newShareToken();

  const updated = await list.save();
  notificationService.listUpdated(updated, before);

  const response: Record<string, any> = updated.toObject();
  delete response.subscribers;
  delete response.pendingNotificationJobId;
  return { status: 200, response };
}

export default { validation, handler };
