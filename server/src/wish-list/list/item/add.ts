import { check } from 'express-validator';
import List from '../../../models/wishlist.js';
import Item from '../../../models/wishlist-item.js';
import { fail } from '../../../lib/errors.js';
import { mongoId, text } from '../../../lib/validators.js';
import { allIconNames } from '@giftme/shared';
import * as notificationService from '../../../notifications/notification-service.js';

export const validation = [
  text('name', 2, 75, 'Name must be 2-75 characters long'),
  mongoId('listId', 'Invalid List Id'),
  check('link').isString().bail().trim().isURL().withMessage('Invalid link').optional(),
  text('description', 2, 256, 'Description must be 2-256 characters long').optional(),
  check('icon').isString().bail().isIn(allIconNames).withMessage('Invalid Icon').optional({ values: 'null' })
];

export async function handler(req) {
  const { name, listId, link, description, icon } = req.validParams;

  const list = await List.findOne({ owner: req.credentials._id, _id: listId });
  if (!list) {
    throw fail(404, 'Target list not found');
  }

  const item = new Item();
  item.owner = req.credentials._id;
  item.name = name;
  if (link) item.link = link;
  if (description) item.description = description;
  if (icon) item.icon = icon;

  await item.save();

  // newest items first
  list.items.unshift(item._id);
  await list.save();

  notificationService.itemCreated(item, list);

  return { status: 201, response: item };
}

export default { validation, handler };
