const flag = (value: string | undefined, fallback = false) =>
  value === undefined || value === '' ? fallback : ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());

const list = (value: string | undefined) => (value ? value.split(',').map(s => s.trim()).filter(Boolean) : []);

/**
 * All runtime configuration comes from environment variables (see .env.example).
 * Values are read once at import time; call assertConfig() at startup to fail fast
 * when something required is missing.
 */
const config = {
  env: process.env.NODE_ENV || 'development',
  database: {
    url: process.env.DATABASE_URL
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },
  redis: {
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT ? Number(process.env.REDIS_PORT) : 6379,
    password: process.env.REDIS_PASSWORD,
    queuePrependName: process.env.REDIS_QUEUE_PREPEND || 'DEV'
  },
  sendingNotifications: flag(process.env.SENDING_NOTIFICATIONS),
  sendingEmails: flag(process.env.SENDING_EMAILS),
  sendgrid: {
    key: process.env.SENDGRID_KEY,
    from: process.env.EMAIL_FROM || 'admin@gimmie.gifts'
  },
  // Directory containing the built Angular app. When set, the server serves it (and falls back to index.html) next to /api.
  staticDir: process.env.STATIC_DIR || undefined,
  clientUrl: process.env.CLIENT_URL || 'https://www.gimmie.gifts',
  // Comma separated list of allowed browser origins. Empty = any origin in development, same-origin only in production.
  corsOrigins: list(process.env.CORS_ORIGINS),
  // Number of reverse proxies in front of the app (Heroku = 1). Needed for correct client IPs / rate limiting.
  trustProxy: process.env.TRUST_PROXY === undefined ? 1 : Number(process.env.TRUST_PROXY),
  rateLimit: {
    enabled: flag(process.env.RATE_LIMIT, (process.env.NODE_ENV || 'development') !== 'test'),
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.RATE_LIMIT_MAX) || 30,
    // requests per window per IP for the (much chattier) wishlist API
    apiMax: Number(process.env.RATE_LIMIT_API_MAX) || 600
  }
};

export type AppConfig = typeof config;

export function assertConfig(c: AppConfig = config) {
  const missing: string[] = [];
  if (!c.database.url) missing.push('DATABASE_URL');
  if (!c.jwt.secret) missing.push('JWT_SECRET');
  if (c.sendingEmails && !c.sendgrid.key) missing.push('SENDGRID_KEY (SENDING_EMAILS is on)');
  if (c.sendingNotifications && !c.redis.host) missing.push('REDIS_HOST (SENDING_NOTIFICATIONS is on)');
  if (missing.length) {
    throw new Error(`Missing required configuration: ${missing.join(', ')}`);
  }
}

export default config;
