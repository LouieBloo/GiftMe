import List from '../../models/wishlist.js';
import { fail } from '../../lib/errors.js';
import { check } from 'express-validator';
import { SHARE_TOKEN_PATTERN } from '../../lib/share-token.js';
import { claimerOf } from '../../authentication/claimer.js';
import { viewList } from '../../engagement/list/create.js';
import { presentLists } from './present.js';

export const validation = [
  check('token').isString().bail().matches(SHARE_TOKEN_PATTERN).withMessage('Invalid share link')
];

/**
 * Views a list through its share link. Works without an account, but only while the owner has
 * switched the list to link sharing; otherwise it is indistinguishable from a list that doesn't exist.
 */
export async function handler(req) {
  const lists = await List.find({ shareToken: req.validParams.token, visibility: 'link' })
    .populate('owner', { name: 1 })
    .populate('items')
    .lean();
  if (lists.length === 0) throw fail(404, 'List not found');

  // record that this person looked at the list; must run before presentLists, which strips the share token from visitors
  viewList(req, lists[0]);

  await presentLists(lists, claimerOf(req));

  return { status: 200, response: lists };
}

export default { validation, handler };
