import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';

describe('serving the Angular build (STATIC_DIR)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'giftme-static-'));
  let app: any;

  beforeAll(async () => {
    fs.writeFileSync(path.join(dir, 'index.html'), '<html>spa</html>');
    fs.writeFileSync(path.join(dir, 'main.js'), 'console.log(1)');
    process.env.STATIC_DIR = dir;
    vi.resetModules();
    app = (await import('../app.js')).createApp();
  });

  afterAll(() => {
    delete process.env.STATIC_DIR;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('serves real files', async () => {
    const res = await request(app).get('/main.js');
    expect(res.status).toBe(200);
    expect(res.text).toBe('console.log(1)');
  });

  it('falls back to index.html for client-side routes', async () => {
    const res = await request(app).get('/wishlists/abc123');
    expect(res.status).toBe(200);
    expect(res.text).toContain('spa');
  });

  it('keeps unknown /api paths as JSON 404s and the API reachable', async () => {
    expect((await request(app).get('/api/nope')).status).toBe(404);
    expect((await request(app).get('/api/nope')).body.error.message).toBe('Not Found');
    expect((await request(app).get('/api/')).text).toBe('beating...');
  });
});
