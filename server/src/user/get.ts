import User from '../models/user.js';
import { fail } from '../lib/errors.js';
import { mongoId } from '../lib/validators.js';

export const validation = [mongoId('id', 'Id must be a valid id')];

export async function handler(req) {
  const user = await User.findById(req.validParams.id, { name: 1, lastOnline: 1 }).lean();
  if (!user) {
    throw fail(404, { message: 'User not found' });
  }
  return { status: 200, response: user };
}

export default { validation, handler };
