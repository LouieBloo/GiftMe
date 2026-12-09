import User from '../models/user.js';
import { fail } from '../lib/errors.js';
import { text } from '../lib/validators.js';
import { hashResetToken } from '../lib/passwords.js';

export const validation = [
  text('password', 8, 36, 'Password must be 8-36 characters long'),
  text('token', 1, 100, 'Token is incorrect length')
];

export async function handler(req) {
  const { token, password } = req.validParams;
  const user = await User.findOne({ 'passwordReset.token': hashResetToken(token) });

  if (!user) {
    throw fail(404, { message: 'Invalid token.' });
  }
  if (!user.checkToken(token)) {
    throw fail(401, { error: { token: { msg: 'Token expired.' } } });
  }

  await user.setPassword(password);
  user.clearPasswordReset(); // single use
  await user.save();

  return { status: 200, response: 'Ok' };
}

export default { validation, handler };
