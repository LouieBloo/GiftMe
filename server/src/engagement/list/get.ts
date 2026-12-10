import mongoose from 'mongoose';
import { check } from 'express-validator';
import Engagement from '../../models/engagement.js';
import List from '../../models/wishlist.js';

const DEFAULT_LIMIT = 20;

export const validation = [
  check('limit').isInt({ min: 1, max: 100 }).withMessage('Limit must be a number from 1 to 100').toInt().optional()
];

export async function handler(req) {
  const limit = req.validParams.limit ?? DEFAULT_LIMIT;

  // most recently viewed lists first, one row per list
  const recent = await Engagement.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(req.credentials._id)) } },
    { $sort: { dateCreated: -1 } },
    { $group: { _id: '$list', dateCreated: { $first: '$dateCreated' }, shareToken: { $first: '$shareToken' } } },
    { $sort: { dateCreated: -1 } },
    { $limit: limit }
  ]);

  if (recent.length === 0) {
    return { status: 200, response: [] };
  }

  const lists = await List.find(
    // lists that have since stopped being shared drop out of the history
    { _id: { $in: recent.map(e => e._id) }, visibility: 'link' },
    { _id: 1, finishDate: 1, name: 1, items: 1, shareToken: 1 }
  )
    .populate('owner', { name: 1 })
    .populate('items', { name: 1 })
    .lean();
  const byId = new Map(lists.map(l => [String(l._id), l]));

  // re-apply the engagement order; lists deleted since being viewed are dropped
  const response: any[] = [];
  for (const engagement of recent) {
    const list = byId.get(String(engagement._id));
    // a regenerated link revokes old access: only lists still reachable through the token this viewer used
    if (list && engagement.shareToken && engagement.shareToken === list.shareToken) {
      (list as any).engagement = { dateCreated: engagement.dateCreated };
      response.push(list);
    }
  }

  return { status: 200, response };
}

export default { validation, handler };
