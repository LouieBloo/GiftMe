/** What a claimer gets back after changing their claim: the item as they see it, without hashes or other people's data. */
export function claimedItemView(item, credentials?: { _id?: string; name?: string }) {
  const view: Record<string, unknown> = item.toObject();
  const guest = item.guestClaim?.tokenHash ? { name: item.guestClaim.name || 'A guest' } : null;
  delete view.guestClaim;
  if (item.claimedUser?._id) {
    view.claimedUser = { _id: item.claimedUser._id, name: credentials?.name };
  } else if (guest) {
    view.claimedUser = guest;
  } else {
    delete view.claimedUser;
  }
  view.claimedByMe = Boolean(item.claimedUser?._id || guest);
  return view;
}
