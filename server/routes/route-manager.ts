import type { Request, Response, RequestHandler } from 'express';
import { validationResult, matchedData } from 'express-validator';
import { ApiError } from '../src/lib/errors.js';
import { logError } from '../src/lib/logger.js';

/**
 * Wraps a { validation, handler } module into express middleware:
 *  - validation failures => 422 { error: { field: { msg, ... } } }
 *  - handler returns { status?, response } => JSON with that status (default 200)
 *  - handler throws ApiError => that status with { error, status } as the JSON body
 *  - anything else => logged, generic 500
 * Validated/sanitized input is available to the handler as req.validParams.
 */
export interface RouteResult {
  status?: number;
  response?: unknown;
}

export interface Route {
  validation: RequestHandler[];
  handler: (req: Request, res: Response) => Promise<RouteResult> | RouteResult;
}

/** Every error body is { error: { message } | { <field>: { msg } }, status }. */
function errorBody(err: ApiError) {
  const e = err.error;
  if (typeof e === 'string') return { error: { message: e }, status: err.status };
  if (e && typeof e === 'object' && 'error' in e) return { ...e, status: err.status };
  return { error: e, status: err.status };
}

export default function routeManager(route: Route): RequestHandler[] {
  return [
    ...route.validation,
    async (req: Request, res: Response) => {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(422).json({ error: errors.mapped(), status: 422 });
      }
      req.validParams = matchedData(req);

      try {
        const result = await route.handler(req, res);
        return res.status(result.status ?? 200).json(result.response);
      } catch (error) {
        if (error instanceof ApiError) {
          return res.status(error.status).json(errorBody(error));
        }
        logError('route', error, { req, status: 500 });
        return res.status(500).json({ error: { message: 'Internal server error' }, status: 500 });
      }
    }
  ];
}
