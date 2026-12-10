import { check } from 'express-validator';
import List from '../../models/wishlist.js';
import { fail } from '../../lib/errors.js';
import { mongoId } from '../../lib/validators.js';
import { claimerOf } from '../../authentication/claimer.js';
import { presentLists } from './present.js';

const SORTS = ['dateCreated', '-dateCreated', 'name', '-name', 'finishDate', '-finishDate'];

export const validation = [
  mongoId('id', 'Id must be a valid id').optional(),
  check('sort').isString().bail().isIn(SORTS).withMessage(`Sort must be one of ${SORTS.join(', ')}`).optional()
];

/**
 * The caller's own lists: one (by id) or all of them. Other people's lists are only reachable
 * through their share link (see view.ts), so a list id alone never grants access.
 */
export async function handler(req) {
  const filter: Record<string, any> = { owner: req.credentials._id };
  if (req.validParams.id) filter._id = req.validParams.id;

  let query = List.find(filter)
    .populate('owner', { name: 1 })
    .populate('items');
  if (req.validParams.sort) query = query.sort(req.validParams.sort);
  const lists = await query.lean();
  if (req.validParams.id && lists.length === 0) throw fail(404, 'List not found');

  await presentLists(lists, claimerOf(req));

  return { status: 200, response: lists };
}

export default { validation, handler };
