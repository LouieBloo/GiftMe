import { check } from 'express-validator';

/** A Mongo ObjectId passed as a plain string (rejects arrays/objects => no NoSQL operator injection). */
export const mongoId = (field, message) => check(field).isString().bail().trim().isMongoId().withMessage(message || `${field} must be a valid id`);

/** A plain string with a length range. */
export const text = (field, min, max, message) =>
  check(field).isString().bail().trim().isLength({ min, max }).withMessage(message);
