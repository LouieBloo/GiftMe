import User from '../models/user.js';
import List from '../models/wishlist.js';
import Item from '../models/wishlist-item.js';
import ApplicationLog from '../models/application-log.js';
import type { Model } from 'mongoose';
import { optionalScalar } from '../lib/validators.js';

const DAY = 24 * 60 * 60 * 1000;

export const validation = [optionalScalar('days').isInt({ min: 7, max: 90 }).toInt()];

/** New documents per day for the last `days` days, with zero-filled gaps. */
async function perDay(model: Model<any>, field: string, since: Date, days: number) {
  const rows = await model.aggregate<{ _id: string; count: number }>([
    { $match: { [field]: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: `$${field}` } }, count: { $sum: 1 } } }
  ]);
  const byDay = new Map(rows.map(r => [r._id, r.count]));
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(since.getTime() + i * DAY).toISOString().slice(0, 10);
    return { date, count: byDay.get(date) ?? 0 };
  });
}

export async function handler(req) {
  const days: number = req.validParams.days ?? 30;
  const now = Date.now();
  const startOfToday = new Date(new Date(now).toISOString().slice(0, 10));
  const since = new Date(startOfToday.getTime() - (days - 1) * DAY);

  const [
    users, admins, disabled, lists, sharedLists, items, claimed, purchased,
    active7, active30, errors24h, errors7d, warnings7d, newUsers, newLists
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isAdmin: true }),
    User.countDocuments({ disabled: true }),
    List.countDocuments(),
    List.countDocuments({ visibility: 'link' }),
    Item.countDocuments(),
    Item.countDocuments({ dateClaimed: { $exists: true } }),
    Item.countDocuments({ 'purchased.datePurchased': { $exists: true } }),
    User.countDocuments({ lastOnline: { $gte: new Date(now - 7 * DAY) } }),
    User.countDocuments({ lastOnline: { $gte: new Date(now - 30 * DAY) } }),
    ApplicationLog.countDocuments({ level: 'error', createdAt: { $gte: new Date(now - DAY) } }),
    ApplicationLog.countDocuments({ level: 'error', createdAt: { $gte: new Date(now - 7 * DAY) } }),
    ApplicationLog.countDocuments({ level: 'warn', createdAt: { $gte: new Date(now - 7 * DAY) } }),
    perDay(User, 'dateCreated', since, days),
    perDay(List, 'dateCreated', since, days)
  ]);

  return {
    response: {
      totals: { users, admins, disabled, lists, sharedLists, items, claimed, purchased },
      active: { last7Days: active7, last30Days: active30 },
      errors: { last24Hours: errors24h, last7Days: errors7d, warningsLast7Days: warnings7d },
      growth: { days, users: newUsers, lists: newLists }
    }
  };
}

export default { validation, handler };
