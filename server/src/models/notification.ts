import mongoose from 'mongoose';

const { Schema } = mongoose;

const notificationsSchema = new Schema({
  type: { type: String, required: true },
  to: { type: Schema.Types.ObjectId, ref: 'users' },
  data: { type: Schema.Types.Mixed },
  dateCreated: { type: Date, default: Date.now }
});

export default mongoose.model('notifications', notificationsSchema);
