import crypto from 'node:crypto';

/** A random, URL-safe token (144 bits) for share links. */
export const newShareToken = () => crypto.randomBytes(18).toString('base64url');

export const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
