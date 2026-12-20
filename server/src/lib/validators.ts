import { check } from 'express-validator';

/** A Mongo ObjectId passed as a plain string (rejects arrays/objects => no NoSQL operator injection). */
export const mongoId = (field, message) => check(field).isString().bail().trim().isMongoId().withMessage(message || `${field} must be a valid id`);

/** A plain string with a length range. */
export const text = (field, min, max, message) =>
  check(field).isString().bail().trim().isLength({ min, max }).withMessage(message);

/** An optional query parameter that must be a single value. Repeated params (?x=1&x=2) arrive as arrays and are checked per element by the standard validators, so they must be refused first. */
export const optionalScalar = (field) => check(field).optional().custom(v => typeof v !== 'object').withMessage(`${field} must be a single value`).bail();
