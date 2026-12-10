/** What a subscribe/unsubscribe call returns: whether the caller is subscribed, never the raw subscriber list. */
export const subscriptionState = (list, userId) => ({
  _id: list._id,
  isSubscribed: list.subscribers.some(s => String(s.userId) === String(userId))
});
