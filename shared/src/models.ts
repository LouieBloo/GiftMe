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
