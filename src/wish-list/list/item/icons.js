import { iconNames } from '../../../../config/icon-whitelist.js';

export const validation = [];

export async function handler() {
  return { status: 200, response: iconNames };
}

export default { validation, handler };
