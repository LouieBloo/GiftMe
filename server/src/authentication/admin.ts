/*
 * Admin gate. Runs after requireAuth and checks the database on every request (not the JWT),
 * so removing isAdmin or disabling an account takes effect immediately.
 */
import type { Request, Response, NextFunction } from 'express';
import User from '../models/user.js';
import { logError } from '../lib/logger.js';

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.credentials?._id;
    const user = id ? await User.findById(id, { isAdmin: 1, disabled: 1 }).lean() : null;
    if (!user?.isAdmin || user.disabled) {
      return res.status(403).json({ error: { message: 'Forbidden' }, status: 403 });
    }
    next();
  } catch (error) {
    logError('admin', error, { req, status: 500 });
    res.status(500).json({ error: { message: 'Internal server error' }, status: 500 });
  }
}
