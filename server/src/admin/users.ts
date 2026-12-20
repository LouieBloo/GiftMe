import { optionalScalar } from '../lib/validators.js';
import User from '../models/user.js';

const SORTS = ['name', 'email', 'dateCreated', 'lastOnline'];

export const validation = [
  optionalScalar('page').isInt({ min: 1 }).toInt(),
  optionalScalar('pageSize').isInt({ min: 1, max: 100 }).toInt(),
  optionalScalar('search').isString().bail().trim().isLength({ max: 100 }),
  optionalScalar('sort').isIn(SORTS),
  optionalScalar('dir').isIn(['asc', 'desc'])
];

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function handler(req) {
  const { page = 1, pageSize = 25, search, sort = 'dateCreated', dir = 'desc' } = req.validParams;
  const filter = search
    ? { $or: ['name', 'email'].map(field => ({ [field]: { $regex: escapeRegex(search), $options: 'i' } })) }
    : {};

  const [items, total] = await Promise.all([
    User.find(filter, { name: 1, email: 1, dateCreated: 1, lastOnline: 1, isAdmin: 1, disabled: 1 })
      // _id as a tiebreaker keeps paging stable when many rows share a sort value
      .sort({ [sort]: dir === 'asc' ? 1 : -1, _id: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    User.countDocuments(filter)
  ]);

  return { response: { items, total, page, pageSize } };
}

export default { validation, handler };
