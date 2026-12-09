import List from '../../models/wishlist.js';
import { fail } from '../../lib/errors.js';
import { mongoId } from '../../lib/validators.js';

export const validation = [mongoId('id', 'Id must be a valid id')];

export async function handler(req) {
  const exists = await List.exists({ _id: req.validParams.id });
  if (!exists) throw fail(404, 'Not Found');
  return { status: 200, response: 'Found' };
}

export default { validation, handler };
