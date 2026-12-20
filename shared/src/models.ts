/** API data shapes shared by the Angular app and the Express server (JSON over the wire: ids are strings, dates are ISO strings or Date). */

export interface UserDetails {
  _id: string;
  email: string;
  name: string;
  exp: number;
  iat: number;
}

export interface TokenResponse {
  token: string;
  _id: string;
}

export interface TokenPayload {
  email: string;
  password: string;
  name?: string;
}

export interface RegisterDetails {
  name: string;
  email: string;
  password: string;
}

export interface LoginModel {
  email: string;
  password: string;
}

export interface WishListUser {
  _id?: string;
  name?: string;
  dateClaimed?: Date;
}

export interface WishListItem {
  _id?: string;
  name?: string;
  owner?: WishListUser;
  link?: string;
  listId?: string;
  description?: string;
  icon?: string;
  /** Who claimed it, as far as this viewer may know: a user/guest name, `true` (claimed, anonymous viewer) or empty. */
  claimedUser?: WishListUser | boolean | null;
  /** True when the viewer (logged in, or the guest browser) holds the claim. Absent for the list's owner. */
  claimedByMe?: boolean;
  dateCreated?: Date;
  purchased?: any;
  list?: any;
}

export interface ListSubscriber {
  userId?: string;
  subscribedOn?: Date;
}

export interface WishList {
  _id?: string;
  name?: string;
  owner?: WishListUser;
  items?: WishListItem[];
  address?: string;
  dateCreated?: Date;
  finishDate?: any;
  /** Whether the viewer is subscribed to the list's updates (the subscriber list itself is never sent). */
  isSubscribed?: boolean;
  isOwner?: boolean;
  /** Owner only: 'private' lists can only be opened by their owner; 'link' lists by anyone with the share link. */
  visibility?: 'private' | 'link';
  /** Owner only: the secret in the share link. */
  shareToken?: string;
  /** The list has an address that is withheld until the viewer claims an item. */
  addressHidden?: boolean;
}

/** Admin API shapes (see server/src/admin). */
export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  dateCreated: string;
  lastOnline?: string;
  isAdmin?: boolean;
  disabled?: boolean;
}

export interface AdminLogEntry {
  _id: string;
  level: 'error' | 'warn';
  source: string;
  message: string;
  stack?: string;
  context?: unknown;
  request?: { method?: string; path?: string; status?: number; userId?: string };
  createdAt: string;
}

export interface AdminPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminDayCount {
  date: string;
  count: number;
}

export interface AdminStats {
  totals: { users: number; admins: number; disabled: number; lists: number; sharedLists: number; items: number; claimed: number; purchased: number };
  active: { last7Days: number; last30Days: number };
  errors: { last24Hours: number; last7Days: number; warningsLast7Days: number };
  growth: { days: number; users: AdminDayCount[]; lists: AdminDayCount[] };
}
