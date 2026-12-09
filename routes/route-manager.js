import { validationResult, matchedData } from 'express-validator';
import { ApiError } from '../src/lib/errors.js';

/**
 * Wraps a { validation, handler } module into express middleware:
 *  - validation failures => 422 { error: { field: { msg, ... } } }
 *  - handler returns { status?, response } => JSON with that status (default 200)
 *  - handler throws ApiError => that status with the error as the JSON body
 *  - anything else => logged, generic 500
 * Validated/sanitized input is available to the handler as req.validParams.
 */
export default function routeManager(route) {
  return [
    ...route.validation,
    async (req, res) => {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(422).json({ error: errors.mapped() });
      }
      req.validParams = matchedData(req);

      try {
        const result = await route.handler(req, res);
        return res.status(result.status ?? 200).json(result.response);
      } catch (error) {
        if (error instanceof ApiError) {
          return res.status(error.status).json(error.error);
        }
        console.error(error);
        return res.status(500).json({ message: 'Internal server error' });
      }
    }
  ];
}
