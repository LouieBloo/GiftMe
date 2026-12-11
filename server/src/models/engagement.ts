import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'users', required: true },
  list: { type: Schema.Types.ObjectId, ref: 'wishlist' },
  /** The share token the viewer used. History only reopens a list while this is still its current token. */
  shareToken: { type: String },
  dateCreated: { type: Date, default: Date.now }
});

export default mongoose.model('engagement', schema);
