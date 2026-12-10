import type { JwtPayload } from 'jsonwebtoken';

/** What generateJwt() puts in the token (see models/user.ts). */
export interface AuthCredentials extends JwtPayload {
  _id: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth / optionalAuth. */
      credentials?: AuthCredentials;
      /** Validated + sanitized input, set by routeManager. */
      validParams: Record<string, any>;
    }
  }
}
