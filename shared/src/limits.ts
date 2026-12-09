/** Input length limits enforced by the API (express-validator) and reusable for client-side form validation. */
export interface LengthRange {
  min: number;
  max: number;
}

export const limits = {
  user: {
    name: { min: 2, max: 60 },
    password: { min: 8, max: 36 }
  },
  list: {
    name: { min: 2, max: 60 },
    address: { min: 2, max: 256 }
  },
  item: {
    name: { min: 2, max: 75 },
    description: { min: 2, max: 256 },
    icon: { min: 2, max: 60 }
  }
} as const satisfies Record<string, Record<string, LengthRange>>;

export const isWithin = (value: string, range: LengthRange): boolean =>
  value.length >= range.min && value.length <= range.max;
