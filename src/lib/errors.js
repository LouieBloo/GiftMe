/**
 * An error a handler throws on purpose. `error` is the JSON body returned to the client,
 * `status` the HTTP status. Anything else that escapes a handler is treated as a 500.
 */
export class ApiError extends Error {
  constructor(status, error) {
    super(typeof error === 'string' ? error : 'API error');
    this.name = 'ApiError';
    this.status = status;
    this.error = error;
  }
}

export const fail = (status, error) => new ApiError(status, error);
