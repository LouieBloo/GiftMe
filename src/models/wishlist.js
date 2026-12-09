import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema({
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
  pendingNotificationJobId: { type: String }
});

schema.methods.addSubscriber = function (userId) {
  if (!this.subscribers.some(s => String(s.userId) === String(userId))) {
    this.subscribers.push({ userId: new mongoose.Types.ObjectId(String(userId)) });
  }
};

schema.methods.removeSubscriber = function (userId) {
  this.subscribers = this.subscribers.filter(s => String(s.userId) !== String(userId));
};

export default mongoose.model('wishlist', schema);
