import { apiErrorMessage } from './api-error';

describe('apiErrorMessage', () => {
  it('reads a plain message from the response body', () => {
    expect(apiErrorMessage({ error: { error: { message: 'Nope' } } })).toBe('Nope');
  });

  it('reads the first validation message', () => {
    expect(apiErrorMessage({ error: { error: { link: { msg: 'Bad link' } } } })).toBe('Bad link');
  });

  it('falls back to the transport error, then the default', () => {
    expect(apiErrorMessage({ message: 'Http failure' })).toBe('Http failure');
    expect(apiErrorMessage({}, 'Fallback')).toBe('Fallback');
  });
});
