import mongoose from 'mongoose';
import List from '../../models/wishlist.js';
import { fail } from '../../lib/errors.js';
import { mongoId } from '../../lib/validators.js';

export const validation = [mongoId('id', 'Id must be a valid id')];

const BAD_ORDER = 'Items must list each item of the list exactly once';

export async function handler(req) {
  const { id } = req.validParams;
  const owner = req.credentials._id;
  const ids = req.body?.items;

  if (!Array.isArray(ids) || !ids.every(i => typeof i === 'string' && mongoose.isValidObjectId(i) && /^[a-f\d]{24}$/i.test(i))) {
    throw fail(400, 'Items must be an array of valid ids');
  }

  const list = await List.findOne({ _id: id, owner });
  if (!list) throw fail(404, 'Target list not found');

  const current = list.items.map(String);
  const requested = ids.map(i => i.toLowerCase());
  if (requested.length !== current.length || new Set(requested).size !== requested.length) throw fail(400, BAD_ORDER);
  const known = new Set(current);
  if (!requested.every(i => known.has(i))) throw fail(400, BAD_ORDER);

  list.items = requested as any;
  await list.save();

  return { status: 200, response: { items: requested } };
}

export default { validation, handler };
