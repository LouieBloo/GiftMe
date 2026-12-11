import { check } from 'express-validator';
import Item from '../../../models/wishlist-item.js';
import { fail } from '../../../lib/errors.js';
import { mongoId, text } from '../../../lib/validators.js';
import { allIconNames } from '@giftme/shared';
import * as notificationService from '../../../notifications/notification-service.js';

export const validation = [
  mongoId('id', 'Id must be a valid id'),
  text('name', 2, 75, 'Name must be 2-75 characters long').optional(),
  check('link').isString().bail().trim().isURL().withMessage('Invalid link').optional({ values: 'falsy' }),
  text('description', 2, 256, 'Invalid Description').optional({ values: 'falsy' }),
  check('icon').isString().bail().isIn(allIconNames).withMessage('Invalid Icon').optional({ values: 'falsy' })
];

export async function handler(req) {
  const { name, link, description, icon } = req.validParams;

  // presence is read from the raw body: matchedData drops explicit nulls
  const body = req.body ?? {};
  if (!['name', 'link', 'description', 'icon'].some(k => k in body)) {
    throw fail(400, 'Need something to update!');
  }

  const item = await Item.findOne({ owner: req.credentials._id, _id: req.validParams.id });
  if (!item) {
    throw fail(404, 'Target item not found');
  }

  // keep a copy so notifications can diff before/after
  const before = JSON.parse(JSON.stringify(item));

  // a name can't be blank, so it is only replaced when given
  if (name) item.name = name;
  // true PATCH: omitted = unchanged, null = clear
  if ('link' in body) item.link = link || null;
  if ('description' in body) item.description = description || null;
  if ('icon' in body) item.icon = icon || null;

  const updated = await item.save();
  notificationService.itemUpdated(updated, before);

  // never reveal to the list owner who claimed the item
  const response = updated.toObject();
  delete response.claimedUser;
  delete response.guestClaim;

  return { status: 200, response };
}

export default { validation, handler };
