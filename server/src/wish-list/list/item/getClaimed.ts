import mongoose from 'mongoose';
import Item from '../../../models/wishlist-item.js';

export const validation = [];

export async function handler(req) {
  const claimedItems = await Item.aggregate([
    { $match: { 'claimedUser._id': new mongoose.Types.ObjectId(String(req.credentials._id)) } },
    { $lookup: { from: 'users', localField: 'owner', foreignField: '_id', as: 'owner' } },
    { $unwind: '$owner' },
    { $lookup: { from: 'wishlists', localField: '_id', foreignField: 'items', as: 'list' } },
    { $unwind: '$list' },
    {
      $project: {
        dateCreated: 1, dateClaimed: 1, link: 1, _id: 1, name: 1, description: 1, icon: 1,
        'list.name': 1, 'list._id': 1, 'list.visibility': 1,
        'list.shareToken': { $cond: [{ $eq: ['$list.visibility', 'link'] }, '$list.shareToken', null] }, 'owner.name': 1, purchased: 1
      }
    },
    { $sort: { dateClaimed: -1 } },
    { $limit: 100 }
  ]);

  return { status: 200, response: claimedItems };
}

export default { validation, handler };
