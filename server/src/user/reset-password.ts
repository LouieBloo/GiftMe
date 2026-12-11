import { check } from 'express-validator';
import User from '../models/user.js';
import { logError } from '../lib/logger.js';

export const validation = [
  check('email').isString().bail().trim().isEmail().normalizeEmail().withMessage('Not a valid email.')
];

/**
 * Always answers "Ok" whether or not the email is registered, so the endpoint can't be used
 * to discover which emails have accounts.
 */
export async function handler(req) {
  const user = await User.findOne({ email: req.validParams.email });

  if (user) {
    const token = user.resetPassword();
    await user.save();
    try {
      await user.sendResetPasswordEmail(token);
    } catch (err) {
      logError('email', err, { req, context: { action: 'reset-password' } });
    }
  }

  return { status: 200, response: 'Ok' };
}

export default { validation, handler };
