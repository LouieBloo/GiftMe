import { body } from 'express-validator';
import User from '../models/user.js';
import { fail } from '../lib/errors.js';
import { mongoId } from '../lib/validators.js';

export const validation = [
  mongoId('id', 'Id must be a valid id'),
  body('isAdmin').optional().isBoolean({ strict: true }).withMessage('isAdmin must be true or false'),
  body('disabled').optional().isBoolean({ strict: true }).withMessage('disabled must be true or false')
];

export async function handler(req) {
  const { id, isAdmin, disabled } = req.validParams;
  if (isAdmin === undefined && disabled === undefined) {
    throw fail(422, { message: 'Nothing to update' });
  }
  // an admin locking themselves out would leave nobody able to undo it from the UI
  if (id === String(req.credentials?._id) && (isAdmin === false || disabled === true)) {
    throw fail(400, { message: "You can't remove your own admin access or disable your own account" });
  }

  const update: Record<string, boolean> = {};
  if (isAdmin !== undefined) update.isAdmin = isAdmin;
  if (disabled !== undefined) update.disabled = disabled;

  const user = await User.findByIdAndUpdate(id, { $set: update }, { new: true, projection: { name: 1, email: 1, dateCreated: 1, lastOnline: 1, isAdmin: 1, disabled: 1 } }).lean();
  if (!user) throw fail(404, { message: 'User not found' });
  return { response: user };
}

export default { validation, handler };
