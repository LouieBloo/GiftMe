import List from '../../models/wishlist.js';
import { text } from '../../lib/validators.js';

export const validation = [
  text('name', 2, 60, 'Name must be 2-60 characters long').optional()
];

export async function handler(req) {
  const list = new List();
  if (req.validParams.name) list.name = req.validParams.name;
  list.owner = req.credentials._id;
  await list.save();
  return { status: 201, response: list };
}

export default { validation, handler };
