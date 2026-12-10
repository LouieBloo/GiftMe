/*
 * Identifies who is claiming gifts: a logged-in user (req.credentials) and/or a guest, who proves
 * their identity with a random token their browser keeps and sends as the X-Guest-Token header.
 * Only a SHA-256 hash of the guest token is ever stored.
 */
import crypto from 'node:crypto';
import type { Request } from 'express';
import { fail } from '../lib/errors.js';

const GUEST_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export interface Claimer {
  userId?: string;
  guestHash?: string;
}

export const hashGuestToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

/** Whoever the request identifies (either, both or neither); never throws. */
export function claimerOf(req: Request): Claimer {
  const claimer: Claimer = {};
  if (req.credentials?._id) claimer.userId = String(req.credentials._id);
  const header = req.get('x-guest-token');
  if (header && GUEST_TOKEN_PATTERN.test(header)) claimer.guestHash = hashGuestToken(header);
  return claimer;
}

/** Like claimerOf, but rejects the request with 401 when it identifies nobody. */
export function requireClaimer(req: Request): Claimer {
  const claimer = claimerOf(req);
  if (!claimer.userId && !claimer.guestHash) throw fail(401, 'Log in or continue as a guest to do that');
  return claimer;
}

/** Mongo filter matching items this claimer has claimed (a logged-in user may also manage their earlier guest claims). */
export function ownClaimFilter(claimer: Claimer) {
  const options: Record<string, unknown>[] = [];
  if (claimer.userId) options.push({ 'claimedUser._id': claimer.userId });
  if (claimer.guestHash) options.push({ 'guestClaim.tokenHash': claimer.guestHash });
  return { $or: options };
}

/** True when the claimer holds the given (lean or hydrated) item's claim. */
export function holdsClaim(claimer: Claimer, item: any): boolean {
  if (claimer.userId && item.claimedUser?._id && String(item.claimedUser._id) === claimer.userId) return true;
  return Boolean(claimer.guestHash && item.guestClaim?.tokenHash === claimer.guestHash);
}
