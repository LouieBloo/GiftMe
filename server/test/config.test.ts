import { describe, it, expect } from 'vitest';
import { assertConfig } from '../config/main-app-config.js';

const base = () => ({
  database: { url: 'mongodb://x' },
  jwt: { secret: 's' },
  sendingEmails: false,
  sendingNotifications: false,
  sendgrid: {},
  redis: {}
});

describe('assertConfig', () => {
  it('passes with the minimum configuration', () => {
    expect(() => assertConfig(base())).not.toThrow();
  });

  it('reports every missing required setting at once', () => {
    const c = { ...base(), database: {}, jwt: {} };
    expect(() => assertConfig(c)).toThrow(/DATABASE_URL.*JWT_SECRET/);
  });

  it('requires a SendGrid key only when emails are on', () => {
    expect(() => assertConfig({ ...base(), sendingEmails: true })).toThrow(/SENDGRID_KEY/);
    expect(() => assertConfig({ ...base(), sendingEmails: true, sendgrid: { key: 'SG.x' } })).not.toThrow();
  });

  it('requires redis only when notifications are on', () => {
    expect(() => assertConfig({ ...base(), sendingNotifications: true })).toThrow(/REDIS_HOST/);
    expect(() => assertConfig({ ...base(), sendingNotifications: true, redis: { host: 'h' } })).not.toThrow();
  });
});
