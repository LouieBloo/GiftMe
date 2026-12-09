/**
 * Pulls a human readable message out of an API error response.
 * The server replies with `{ error: { message } }` or, for validation failures,
 * `{ error: { <field>: { msg } } }`.
 */
export function apiErrorMessage(error: any, fallback = 'Something went wrong'): string {
  const body = error?.error?.error;
  if (typeof body === 'string') { return body; }
  if (body?.message) { return body.message; }
  if (body && typeof body === 'object') {
    const field = Object.values<any>(body).find(value => value?.msg);
    if (field) { return field.msg; }
  }
  return error?.message ?? fallback;
}
