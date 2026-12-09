import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'users', required: true },
  list: { type: Schema.Types.ObjectId, ref: 'wishlist' },
  dateCreated: { type: Date, default: Date.now }
});

export default mongoose.model('engagement', schema);
