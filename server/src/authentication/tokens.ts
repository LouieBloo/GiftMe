/*
 * JWT authentication middleware. On success the token payload is available as req.credentials.
 */
import type { Request, Response, NextFunction } from 'express';
import { expressjwt } from 'express-jwt';
import mainConfig from '../../config/main-app-config.js';

const options = {
  secret: mainConfig.jwt.secret as string,
  algorithms: ['HS256' as const],
  requestProperty: 'credentials'
};

const strict = expressjwt(options);
const lenient = expressjwt({ ...options, credentialsRequired: false });

/** Rejects the request with 401 unless it carries a valid token. */
export const requireAuth = strict;

/** Identifies the caller if a valid token is present; otherwise continues anonymously (bad tokens are ignored). */
export const optionalAuth = (req: Request, res: Response, next: NextFunction) =>
  lenient(req, res, (err: unknown) => {
    if (err) delete req.credentials;
    next();
  });
