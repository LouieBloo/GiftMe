import Engagement from '../../models/engagement.js';

/** Records that a (logged-in, non-owner) user viewed a list. Never throws. */
export async function viewList(req, list) {
  const viewerId = req.credentials?._id;
  if (!viewerId) return;
  if (list.owner?._id && String(list.owner._id) === String(viewerId)) return;

  try {
    const engagement = new Engagement();
    engagement.user = viewerId;
    engagement.list = list._id;
    engagement.shareToken = list.shareToken;
    await engagement.save();
  } catch (err) {
    console.error('Error saving view list engagement:', err);
  }
}
