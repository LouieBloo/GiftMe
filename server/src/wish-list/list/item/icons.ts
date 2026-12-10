import { iconNames } from '@giftme/shared';

export const validation = [];

export async function handler() {
  return { status: 200, response: iconNames };
}

export default { validation, handler };
