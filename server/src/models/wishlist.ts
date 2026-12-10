import mongoose from 'mongoose';

const { Schema } = mongoose;

export interface IWishlist {
  name?: string | null;
  owner: mongoose.Types.ObjectId;
  items: mongoose.Types.ObjectId[];
  address?: string | null;
  subscribers: { userId?: mongoose.Types.ObjectId | null; subscribedOn?: Date }[];
  dateCreated: Date;
  finishDate?: Date | null;
  pendingNotificationJobId?: string | null;
  /** 'private' = owner only; 'link' = anyone holding the share link can view the list. */
  visibility?: 'private' | 'link';
  /** Unguessable token used in share links. Only honoured while visibility is 'link'. */
  shareToken?: string | null;
}

export interface IWishlistMethods {
  addSubscriber(userId: unknown): void;
  removeSubscriber(userId: unknown): void;
}

type WishlistModel = mongoose.Model<IWishlist, object, IWishlistMethods>;

const schema = new Schema<IWishlist, WishlistModel, IWishlistMethods>({
  name: { type: String },
  owner: { type: Schema.Types.ObjectId, ref: 'users', required: true },
  items: [{ type: Schema.Types.ObjectId, ref: 'wishlist_item' }],
  address: { type: String },
  subscribers: [{
    userId: { type: Schema.Types.ObjectId, ref: 'users' },
    subscribedOn: { type: Date, default: Date.now }
  }],
  dateCreated: { type: Date, default: Date.now },
  finishDate: { type: Date },
  pendingNotificationJobId: { type: String },
  visibility: { type: String, enum: ['private', 'link'], default: 'private' },
  shareToken: { type: String }
});

schema.index({ shareToken: 1 }, { unique: true, sparse: true });

schema.methods.addSubscriber = function (userId) {
  if (!this.subscribers.some(s => String(s.userId) === String(userId))) {
    this.subscribers.push({ userId: new mongoose.Types.ObjectId(String(userId)) });
  }
};

schema.methods.removeSubscriber = function (userId) {
  this.subscribers = this.subscribers.filter(s => String(s.userId) !== String(userId));
};

export default mongoose.model('wishlist', schema);
