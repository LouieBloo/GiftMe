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
  claimedUser?: WishListUser;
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
  subscribers?: ListSubscriber[];
}
