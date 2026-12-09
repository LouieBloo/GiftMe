import { check } from 'express-validator';
import List from '../../models/wishlist.js';
import User from '../../models/user.js';
import { fail } from '../../lib/errors.js';
import { mongoId } from '../../lib/validators.js';
import { viewList } from '../../engagement/list/create.js';

const SORTS = ['dateCreated', '-dateCreated', 'name', '-name', 'finishDate', '-finishDate'];

export const validation = [
  mongoId('id', 'Id must be a valid id').optional(),
  mongoId('owner', 'Owner must be a valid id').optional(),
  check('sort').isString().bail().isIn(SORTS).withMessage(`Sort must be one of ${SORTS.join(', ')}`).optional()
];

export async function handler(req) {
  // handles a single wishlist (id) or all wishlists of a user (owner)
  const filter: Record<string, any> = {};
  if (req.validParams.id) filter._id = req.validParams.id;
  if (req.validParams.owner) filter.owner = req.validParams.owner;

  if (Object.keys(filter).length === 0) {
    throw fail(400, 'No filter');
  }
  const single = Boolean(req.validParams.id) && !req.validParams.owner;

  let query = List.find(filter)
    .populate('owner', { name: 1 })
    .populate('items');
  if (req.validParams.sort) query = query.sort(req.validParams.sort);
  const lists = await query.lean();
  if (single && lists.length === 0) throw fail(404, 'List not found');

  await nameClaimers(lists, req.credentials);
  hideClaimers(lists, req.credentials);

  // record that this person looked at the list
  if (lists.length === 1) {
    viewList(req, lists[0]);
  }

  return { status: 200, response: lists };
}

/** Adds the claimer's name to claimed items, for the lists where claimers are visible (logged in, not the owner). */
async function nameClaimers(lists, credentials) {
  const callerId = credentials?._id ? String(credentials._id) : null;
  if (callerId === null) return;

  const claimed = lists
    .filter(list => String(list.owner?._id) !== callerId)
    .flatMap(list => list.items)
    .filter(item => item.claimedUser?._id);
  if (claimed.length === 0) return;

  const ids = [...new Set(claimed.map(item => String(item.claimedUser._id)))];
  const users = await User.find({ _id: { $in: ids } }, { name: 1 }).lean();
  const names = new Map(users.map(u => [String(u._id), u.name]));

  for (const item of claimed) {
    const name = names.get(String(item.claimedUser._id));
    if (name) item.claimedUser = { _id: item.claimedUser._id, name };
  }
}

/**
 * Claimer identities are secret from the list owner (it'd spoil the surprise) and, for anonymous
 * visitors, only "is it claimed?" is shown.
 */
function hideClaimers(lists, credentials) {
  const callerId = credentials?._id ? String(credentials._id) : null;
  for (const list of lists) {
    const isOwner = callerId !== null && String(list.owner?._id) === callerId;
    for (const item of list.items) {
      delete item.claimedUserMessage;
      if (isOwner) {
        delete item.claimedUser;
      } else if (callerId === null) {
        item.claimedUser = item.claimedUser ? true : null;
      }
      // logged in and not the owner: keep the claimer visible
    }
  }
}

export default { validation, handler };
