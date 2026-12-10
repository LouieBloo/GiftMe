import mongoose from 'mongoose';

const { Schema } = mongoose;

export interface IWishlistItem {
  name: string;
  link?: string | null;
  description?: string | null;
  owner: mongoose.Types.ObjectId;
  claimedUser?: { _id?: mongoose.Types.ObjectId | null } | null;
  /** A claim made without an account. Only a hash of the guest's browser token is stored. */
  guestClaim?: { tokenHash?: string | null; name?: string | null } | null;
  dateClaimed?: Date | null;
  purchased?: { datePurchased?: Date | null } | null;
  icon?: string | null;
  dateCreated: Date;
}

export interface IWishlistItemMethods {
  claim(userId: unknown): void;
  unClaim(): void;
  purchase(): void;
  unPurchase(): void;
}

type WishlistItemModel = mongoose.Model<IWishlistItem, object, IWishlistItemMethods>;

const schema = new Schema<IWishlistItem, WishlistItemModel, IWishlistItemMethods>({
  name: { type: String, required: true },
  link: { type: String },
  description: { type: String },
  owner: { type: Schema.Types.ObjectId, ref: 'users', required: true },
  claimedUser: {
    _id: { type: Schema.Types.ObjectId, ref: 'users' }
  },
  guestClaim: {
    tokenHash: { type: String },
    name: { type: String }
  },
  dateClaimed: { type: Date },
  purchased: {
    datePurchased: { type: Date }
  },
  icon: { type: String },
  dateCreated: { type: Date, default: Date.now }
});

schema.methods.claim = function (userId) {
  this.claimedUser = { _id: new mongoose.Types.ObjectId(String(userId)) };
  this.dateClaimed = new Date();
};

schema.methods.unClaim = function () {
  this.claimedUser = undefined;
  this.guestClaim = undefined;
  this.dateClaimed = undefined;
  this.purchased = undefined;
};

schema.methods.purchase = function () {
  this.purchased = { datePurchased: new Date() };
};

schema.methods.unPurchase = function () {
  this.purchased = undefined;
};

export default mongoose.model('wishlist_item', schema);
