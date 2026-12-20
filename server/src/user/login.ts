import { check } from 'express-validator';
import User from '../models/user.js';
import { dummyVerify } from '../lib/passwords.js';
import { fail } from '../lib/errors.js';
import { logError } from '../lib/logger.js';

export const validation = [
  check('password').isString().withMessage('Password required'),
  check('email').isString().bail().trim().isEmail().normalizeEmail().withMessage('Invalid email')
];

const invalidCredentials = () => fail(401, {
  error: { password: { msg: 'Invalid password', param: 'password', location: 'body' } }
});

/** Issues the login payload for a user (shared with registration). */
export const loginResponse = (user) => ({ token: user.generateJwt(), _id: user._id });

export async function handler(req) {
  const { email, password } = req.validParams;
  const user = await User.findOne({ email });

  if (!user) {
    await dummyVerify(password);
    throw invalidCredentials();
  }
  if (!(await user.validPassword(password))) {
    throw invalidCredentials();
  }

  if (user.disabled) {
    throw fail(403, { message: 'This account has been disabled' });
  }

  // best effort and not awaited: it feeds the admin "active users" stat and must never slow or fail a login
  User.updateOne({ _id: user._id }, { $set: { lastOnline: new Date() } })
    .catch(err => logError('auth', err, { req, context: { action: 'last-online-update' } }));

  // transparently upgrade legacy password hashes now that we hold the plaintext
  if (user.passwordNeedsUpgrade()) {
    try {
      await user.setPassword(password);
      await user.save();
    } catch (err) {
      logError('auth', err, { req, context: { action: 'password-hash-upgrade' } });
    }
  }

  return { response: loginResponse(user) };
}

export default { validation, handler };
