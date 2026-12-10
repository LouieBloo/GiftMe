import { allIconNames } from '@giftme/shared';

export const validation = [];

export async function handler() {
  return { status: 200, response: allIconNames };
}

export default { validation, handler };
