import { check } from 'express-validator';
import User from '../models/user.js';
import { fail } from '../lib/errors.js';
import { text } from '../lib/validators.js';
import { loginResponse } from './login.js';

export const validation = [
  text('name', 2, 60, 'Name must be 2-60 characters long'),
  check('email').isString().bail().trim().isEmail().normalizeEmail().withMessage('Valid email required'),
  text('password', 8, 36, 'Password must be 8-36 characters long')
];

const emailExists = () => fail(403, { email: { msg: 'Email Exists' } });

export async function handler(req) {
  const { name, email, password } = req.validParams;

  if (await User.findOne({ email })) {
    throw emailExists();
  }

  const user = new User();
  user.name = name.toLowerCase();
  user.email = email;
  await user.setPassword(password);

  try {
    await user.save();
  } catch (err: any) {
    // lost a race with a concurrent registration of the same email (unique index)
    if (err?.code === 11000) throw emailExists();
    throw err;
  }

  return { response: loginResponse(user) };
}

export default { validation, handler };
