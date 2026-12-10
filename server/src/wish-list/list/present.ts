import User from '../../models/user.js';
import { holdsClaim, type Claimer } from '../../authentication/claimer.js';

/**
 * Shapes lean, populated lists (owner + items) for a particular viewer and removes everything the
 * viewer must not see:
 *  - internals (subscriber ids, notification job ids, guest token hashes) are never sent,
 *  - the share token and visibility go to the owner only,
 *  - the address goes to the owner and to people holding a claim on one of the list's items,
 *  - owners never learn who claimed an item; anonymous viewers only learn "claimed or not".
 * Mutates and returns `lists`.
 */
export async function presentLists(lists: any[], viewer: Claimer) {
  await nameClaimers(lists, viewer);

  for (const list of lists) {
    const isOwner = Boolean(viewer.userId) && String(list.owner?._id) === viewer.userId;
    let hasClaim = false;

    for (const item of list.items) {
      const mine = holdsClaim(viewer, item);
      hasClaim ||= mine;
      const claimed = Boolean(item.claimedUser?._id || item.guestClaim?.tokenHash);

      item.claimedByMe = mine;
      if (isOwner) {
        delete item.claimedUser;
        delete item.claimedByMe;
      } else if (item.guestClaim?.tokenHash && viewer.userId) {
        item.claimedUser = { name: item.guestClaim.name || 'A guest' };
      } else if (!viewer.userId) {
        item.claimedUser = claimed ? true : null;
      }
      delete item.guestClaim;
      delete item.claimedUserMessage;
    }

    list.isSubscribed = Boolean(viewer.userId) && (list.subscribers ?? []).some(s => String(s.userId) === viewer.userId);
    delete list.subscribers;
    delete list.pendingNotificationJobId;

    if (!isOwner) {
      delete list.shareToken;
      delete list.visibility;
      if (list.address && !hasClaim) {
        delete list.address;
        list.addressHidden = true;
      }
    }
    list.isOwner = isOwner;
  }
  return lists;
}

/** Adds the claimer's name to user-claimed items, for the lists where claimers are visible (logged in, not the owner). */
async function nameClaimers(lists: any[], viewer: Claimer) {
  if (!viewer.userId) return;

  const claimed = lists
    .filter(list => String(list.owner?._id) !== viewer.userId)
    .flatMap(list => list.items)
    .filter(item => item.claimedUser?._id);
  if (claimed.length === 0) return;

  const ids = [...new Set(claimed.map(item => String(item.claimedUser._id)))];
  const users = await User.find({ _id: { $in: ids } }, { name: 1 }).lean();
  const names = new Map(users.map(u => [String(u._id), u.name]));

  for (const item of claimed) {
    const name = names.get(String(item.claimedUser._id));
    if (name) item.claimedUser = { _id: item.claimedUser._id, name };
  }
}
