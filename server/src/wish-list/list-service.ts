import List from '../models/wishlist.js';

/** Email addresses of everyone subscribed to a list (skips subscribers whose account no longer exists). */
export async function getSubscriberEmails(listId) {
  const list = await List.findById(listId, 'subscribers.userId').populate('subscribers.userId', 'email').lean();
  if (!list) return [];
  return list.subscribers.map(sub => (sub.userId as any)?.email).filter(Boolean);
}
