import mongoose from 'mongoose';

const { Schema } = mongoose;

/** How long a log entry is kept before MongoDB expires it. */
export const LOG_RETENTION_DAYS = 30;

const schema = new Schema({
  level: { type: String, enum: ['error', 'warn'], default: 'error', required: true },
  /** Where it came from, e.g. route, queue, email, notification, startup, process. */
  source: { type: String, required: true },
  message: { type: String, required: true },
  stack: { type: String },
  /** Free-form, redacted details about what was happening. */
  context: { type: Schema.Types.Mixed },
  /** Present when the entry came from an HTTP request. Never holds bodies, headers or tokens; the path is the route pattern (e.g. /api/wishlist/shared/:token). */
  request: {
    method: String,
    path: String,
    status: Number,
    userId: String
  },
  createdAt: { type: Date, default: Date.now }
});

schema.index({ createdAt: 1 }, { expireAfterSeconds: LOG_RETENTION_DAYS * 24 * 60 * 60 });
schema.index({ source: 1, createdAt: -1 });

export default mongoose.model('application-log', schema, 'application-logs');
