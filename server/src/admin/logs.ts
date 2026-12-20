import { optionalScalar } from '../lib/validators.js';
import ApplicationLog from '../models/application-log.js';

export const validation = [
  optionalScalar('page').isInt({ min: 1 }).toInt(),
  optionalScalar('pageSize').isInt({ min: 1, max: 100 }).toInt(),
  optionalScalar('level').isIn(['error', 'warn']),
  optionalScalar('source').isString().bail().trim().isLength({ max: 50 }),
  optionalScalar('search').isString().bail().trim().isLength({ max: 100 }),
  optionalScalar('from').isISO8601().toDate(),
  optionalScalar('to').isISO8601().toDate()
];

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function handler(req) {
  const { page = 1, pageSize = 25, level, source, search, from, to } = req.validParams;

  const filter: Record<string, unknown> = {};
  if (level) filter.level = level;
  if (source) filter.source = source;
  if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ message: rx }, { source: rx }, { 'request.path': rx }];
  }

  const [items, total, sources] = await Promise.all([
    ApplicationLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    ApplicationLog.countDocuments(filter),
    ApplicationLog.distinct('source')
  ]);

  return { response: { items, total, page, pageSize, sources: sources.sort() } };
}

export default { validation, handler };
