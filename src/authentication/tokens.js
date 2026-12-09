/*
 * JWT authentication middleware. On success the token payload is available as req.credentials.
 */
import { expressjwt } from 'express-jwt';
import mainConfig from '../../config/main-app-config.js';

const options = {
  secret: mainConfig.jwt.secret,
  algorithms: ['HS256'],
  requestProperty: 'credentials'
};

const strict = expressjwt(options);
const lenient = expressjwt({ ...options, credentialsRequired: false });

/** Rejects the request with 401 unless it carries a valid token. */
export const requireAuth = strict;

/** Identifies the caller if a valid token is present; otherwise continues anonymously (bad tokens are ignored). */
export const optionalAuth = (req, res, next) =>
  lenient(req, res, (err) => {
    if (err) delete req.credentials;
    next();
  });
