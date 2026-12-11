import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import config from '../config/main-app-config.js';
import ApplicationLog from '../src/models/application-log.js';
import { logError, logWarn, redact, scrub, safePath, flushLogs } from '../src/lib/logger.js';
import { buildApp, quiet, models, bearer, oid } from './helpers.js';

/** Makes the logger believe it is running for real and connected to Mongo, with the write stubbed. */
function enableDbLogging() {
  config.env = 'development';
  vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  return vi.spyOn(ApplicationLog, 'create').mockResolvedValue({} as any);
}

afterEach(() => {
  config.env = 'test';
  vi.restoreAllMocks();
});

describe('redact', () => {
  it('hides sensitive keys, truncates long strings and caps depth', () => {
    const out: any = redact({ email: 'a@b.com', password: 'x', nested: { authToken: 'y', ok: 1 }, long: 'a'.repeat(5000), deep: { a: { b: { c: { d: 1 } } } } });
    expect(out.password).toBe('[redacted]');
    expect(out.nested.authToken).toBe('[redacted]');
    expect(out.nested.ok).toBe(1);
    expect(out.email).toBe('a@b.com');
    expect(out.long.length).toBeLessThan(2100);
    expect(out.deep.a.b.c).toBe('[truncated]');
  });

  it('keeps Dates, RegExps and ObjectIds readable and summarises Buffers', () => {
    const id = new mongoose.Types.ObjectId();
    const out: any = redact({ d: new Date('2026-01-02T03:04:05Z'), r: /ab+c/i, id, buf: Buffer.alloc(5000) });
    expect(out.d).toBe('2026-01-02T03:04:05.000Z');
    expect(out.r).toBe('/ab+c/i');
    expect(out.id).toBe(id.toHexString());
    expect(out.buf).toBe('[Buffer 5000 bytes]');
  });

  it('flattens errors and caps arrays at 20 items', () => {
    expect(redact(new Error('oops'))).toEqual({ name: 'Error', message: 'oops' });
    expect(redact(Array.from({ length: 50 }, (_, i) => i))).toHaveLength(20);
  });
});

describe('scrub', () => {
  it('masks credentials embedded in text', () => {
    expect(scrub('connect mongodb://user:pass@host/db failed')).toBe('connect mongodb://[redacted]@host/db failed');
    expect(scrub('Authorization: Bearer abc.def-123')).toBe('Authorization: Bearer [redacted]');
    expect(scrub('jwt eyJhbGciOi.eyJzdWIiOi.sig_nature ok')).toBe('jwt [redacted-jwt] ok');
  });
});

describe('safePath', () => {
  it('uses the route pattern and never a raw share token', () => {
    expect(safePath({ baseUrl: '/api/wishlist', route: { path: '/shared/:token' }, path: '/shared/SECRET' } as any)).toBe('/api/wishlist/shared/:token');
    expect(safePath({ baseUrl: '', path: '/shared/SECRET123' } as any)).toBe('/shared/:token');
    expect(safePath({ baseUrl: '', path: '/l/SECRET123' } as any)).toBe('/l/:token');
    expect(safePath({ baseUrl: '/api/users', route: { path: '/login' }, path: '/login' } as any)).toBe('/api/users/login');
  });
});

describe('logger', () => {
  let create: any;
  beforeEach(() => {
    quiet();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    create = enableDbLogging();
  });

  it('stores errors with redacted context', async () => {
    logError('queue', new Error('boom'), { context: { password: 'p', jobId: 3 } });
    await flushLogs();
    const doc = create.mock.calls[0][0];
    expect(doc).toMatchObject({ level: 'error', source: 'queue', message: 'boom', context: { password: '[redacted]', jobId: 3 } });
    expect(doc.stack).toContain('boom');
  });

  it('scrubs secrets from the message, the stored stack and the console output', async () => {
    logError('db', new Error('cannot reach mongodb://admin:hunter2@cluster/db'), { context: { token: 't' } });
    await flushLogs();
    const doc = create.mock.calls[0][0];
    expect(doc.message).not.toContain('hunter2');
    expect(doc.stack).not.toContain('hunter2');
    const printed = (console.error as any).mock.calls.flat().join(' ');
    expect(printed).not.toContain('hunter2');
    expect(printed).not.toContain('"t"');
  });

  it('stores warnings at warn level', async () => {
    logWarn('auth', 'odd');
    await flushLogs();
    expect(create.mock.calls[0][0]).toMatchObject({ level: 'warn', message: 'odd' });
    expect(console.warn).toHaveBeenCalled();
  });

  it('stores an empty message instead of failing validation', async () => {
    logError('x', '');
    await flushLogs();
    expect(create.mock.calls[0][0].message).toBe('(empty message)');
  });

  it('never throws when the write fails, and falls back to console', async () => {
    create.mockRejectedValue(new Error('mongo down'));
    expect(() => logError('x', new Error('a'))).not.toThrow();
    await flushLogs();
    expect(console.error).toHaveBeenCalledWith('[logger] could not store log entry:', 'mongo down');
  });

  it('skips the database when not connected', () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
    logError('x', new Error('a'));
    expect(create).not.toHaveBeenCalled();
  });

  it('skips the database under NODE_ENV=test', () => {
    config.env = 'test';
    logError('x', new Error('a'));
    expect(create).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it('flushLogs waits for a write that is still pending', async () => {
    let finish!: () => void;
    create.mockReturnValue(new Promise<void>(resolve => { finish = resolve; }));
    logError('x', new Error('slow'));
    let flushed = false;
    const flushing = flushLogs().then(() => { flushed = true; });
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(flushed).toBe(false);
    finish();
    await flushing;
    expect(flushed).toBe(true);
  });
});

describe('http 500s', () => {
  const dbError = () => vi.spyOn(models.List, 'find').mockImplementation(() => { throw new Error('db exploded'); });

  it('are logged from a route with the route pattern, status and user', async () => {
    quiet();
    const create = enableDbLogging();
    dbError();
    const userId = oid();
    const res = await request(buildApp()).get('/api/wishlist/shared/abcdefghijklmnop1234').set(bearer(userId));
    expect(res.status).toBe(500);
    await flushLogs();
    const doc: any = create.mock.calls.map(c => c[0]).find((d: any) => d.message === 'db exploded');
    expect(doc).toMatchObject({ level: 'error', source: 'route', request: { method: 'GET', status: 500, userId } });
    expect(doc.request.path).toMatch(/^\/api\/wishlist\/shared\/:token$/);
    expect(JSON.stringify(doc)).not.toContain('abcdefghijklmnop1234');
  });

  it('are logged from the app-level error handler without leaking the share token', async () => {
    quiet();
    const create = enableDbLogging();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'giftme-log-'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<html><head></head><body></body></html>');
    const previous = config.staticDir;
    config.staticDir = dir;
    try {
      const app = buildApp({ sharedListLookup: async () => { throw new Error('lookup exploded'); } });
      const res = await request(app).get('/l/SECRETTOKEN123456789');
      expect(res.status).toBe(500);
      await flushLogs();
      const doc: any = create.mock.calls.map(c => c[0]).find((d: any) => d.message === 'lookup exploded');
      expect(doc).toMatchObject({ level: 'error', source: 'http', request: { method: 'GET', status: 500 } });
      expect(JSON.stringify(doc)).not.toContain('SECRETTOKEN123456789');
    } finally {
      config.staticDir = previous;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
