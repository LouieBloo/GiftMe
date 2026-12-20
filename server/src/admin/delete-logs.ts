import { check } from 'express-validator';
import ApplicationLog from '../models/application-log.js';

/** olderThanDays=0 clears everything. It's required so a bare DELETE can never wipe the collection by accident. */
export const validation = [check('olderThanDays').exists().bail().custom(v => typeof v !== 'object').bail().isInt({ min: 0, max: 3650 }).toInt()];

export async function handler(req) {
  const days: number = req.validParams.olderThanDays;
  const filter = days === 0 ? {} : { createdAt: { $lt: new Date(Date.now() - days * 24 * 60 * 60 * 1000) } };
  const { deletedCount } = await ApplicationLog.deleteMany(filter);
  return { response: { deleted: deletedCount } };
}

export default { validation, handler };
