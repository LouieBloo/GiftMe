import { check } from 'express-validator';
import Item from '../../../models/wishlist-item.js';
import { fail } from '../../../lib/errors.js';
import { mongoId, text } from '../../../lib/validators.js';
import { iconNames } from '../../../../config/icon-whitelist.js';
import * as notificationService from '../../../notifications/notification-service.js';

export const validation = [
  mongoId('id', 'Id must be a valid id'),
  text('name', 2, 75, 'Name must be 2-75 characters long').optional(),
  check('link').isString().bail().trim().isURL().withMessage('Invalid link').optional({ values: 'null' }),
  text('description', 2, 256, 'Invalid Description').optional({ values: 'null' }),
  text('icon', 2, 60, 'Invalid Icon').optional({ values: 'null' })
];

export async function handler(req) {
  const { name, link, description, icon } = req.validParams;

  if (!name && !link) {
    throw fail(400, 'Need something to update!');
  }

  const item = await Item.findOne({ owner: req.credentials._id, _id: req.validParams.id });
  if (!item) {
    throw fail(400, 'Target item not found');
  }

  // keep a copy so notifications can diff before/after
  const before = JSON.parse(JSON.stringify(item));

  // a name can't be blank, so it is only replaced when given
  if (name) item.name = name;
  // link and description are replaced wholesale: omitted means cleared
  item.link = link || null;
  item.description = description || null;
  // omitted icon keeps the current one; an icon outside the whitelist clears it
  if (icon) item.icon = iconNames.includes(icon) ? icon : null;

  const updated = await item.save();
  notificationService.itemUpdated(updated, before);

  // never reveal to the list owner who claimed the item
  const response = updated.toObject();
  delete response.claimedUser;

  return { status: 200, response };
}

export default { validation, handler };
