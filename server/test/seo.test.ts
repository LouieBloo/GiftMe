import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import type { SharedListLookup } from '../src/seo/seo.js';

describe('SEO & AI crawler endpoints and HTML meta injection', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'giftme-seo-'));
  let app: any;
  const sharedLookup = vi.fn<SharedListLookup>(async token => {
    if (token === 'ValidShareToken123456') {
      return { name: 'Birthday <Wish> & List', ownerName: 'Alex', itemCount: 3 };
    }
    return null;
  });

  const fixtureHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <!-- SEO:START -->
  <title>Placeholder</title>
  <!-- SEO:END -->
</head>
<body><app-root><!-- SEO:BODY:START --><!-- SEO:BODY:END --></app-root></body>
</html>`;

  beforeAll(async () => {
    fs.writeFileSync(path.join(dir, 'index.html'), fixtureHtml);
    process.env.STATIC_DIR = dir;
    process.env.CLIENT_URL = 'https://gimmie.gifts';
    vi.resetModules();
    const { createApp } = await import('../app.js');
    app = createApp({ sharedListLookup: sharedLookup });
  });

  afterAll(() => {
    delete process.env.STATIC_DIR;
    delete process.env.CLIENT_URL;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('serves robots.txt allowing AI search bots and blocking AI training bots', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('User-agent: OAI-SearchBot');
    expect(res.text).toContain('User-agent: PerplexityBot');
    expect(res.text).toContain('User-agent: Claude-SearchBot');
    expect(res.text).toContain('User-agent: GPTBot\nDisallow: /');
    expect(res.text).toContain('User-agent: Google-Extended\nDisallow: /');
    expect(res.text).toContain('User-agent: CCBot\nDisallow: /');
    expect(res.text).toContain('User-agent: Bytespider\nDisallow: /');
    expect(res.text).toContain('Disallow: /api/');
    expect(res.text).toContain('Disallow: /home$');
    expect(res.text).toContain('Disallow: /home/');
    expect(res.text).not.toMatch(/Disallow: \/home\n/);
    expect(res.text).toContain('Sitemap: https://gimmie.gifts/sitemap.xml');
  });

  it('serves sitemap.xml with only indexable public routes', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/xml');
    expect(res.text).toContain('<loc>https://gimmie.gifts/</loc>');
    expect(res.text).toContain('<loc>https://gimmie.gifts/wishlists</loc>');
    expect(res.text).toContain('<loc>https://gimmie.gifts/contact</loc>');
    expect(res.text).not.toContain('/home');
    expect(res.text).not.toContain('/l/');
  });

  it('serves llms.txt and llms-full.txt as markdown', async () => {
    const shortRes = await request(app).get('/llms.txt');
    expect(shortRes.status).toBe(200);
    expect(shortRes.headers['content-type']).toContain('text/markdown');
    expect(shortRes.text).toContain('# Gimmie Gifts');
    expect(shortRes.text).toContain('https://gimmie.gifts/llms-full.txt');

    const fullRes = await request(app).get('/llms-full.txt');
    expect(fullRes.status).toBe(200);
    expect(fullRes.headers['content-type']).toContain('text/markdown');
    expect(fullRes.text).toContain('## Frequently Asked Questions');
    expect(fullRes.text).toContain('forever free');
  });

  it('sets X-Robots-Tag noindex on /api routes', async () => {
    const res = await request(app).get('/api/');
    expect(res.status).toBe(200);
    expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
  });

  it('injects canonical, OG tags with dimensions, JSON-LD, and semantic body on public routes', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['x-robots-tag']).toBeUndefined();
    expect(res.text).toContain('<link rel="canonical" href="https://gimmie.gifts/">');
    expect(res.text).toContain('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">');
    expect(res.text).toContain('<meta property="og:image" content="https://gimmie.gifts/assets/img/branding/og-image.png">');
    expect(res.text).toContain('<meta property="og:image:width" content="1200">');
    expect(res.text).toContain('<meta property="og:image:height" content="630">');
    expect(res.text).toContain('<script type="application/ld+json">');
    expect(res.text).toContain('"@type":"WebApplication"');
    expect(res.text).toContain('logo-square.png');
    expect(res.text).not.toContain('"@type":"FAQPage"');
    expect(res.text).toContain('<h1>The Forever Free Gift Registry</h1>');

    const contactRes = await request(app).get('/contact');
    expect(contactRes.status).toBe(200);
    expect(contactRes.text).toContain('<h1>Contact Us</h1>');
    expect(contactRes.text).toContain('mailto:giftgimmie@gmail.com');

    const wishlistsRes = await request(app).get('/wishlists');
    expect(wishlistsRes.status).toBe(200);
    expect(wishlistsRes.text).toContain('<h1>Create &amp; Manage Free Wishlists</h1>');
  });

  it('marks private routes as noindex and omits canonical, JSON-LD, and body fallback', async () => {
    const res = await request(app).get('/home');
    expect(res.status).toBe(200);
    expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(res.text).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(res.text).not.toContain('rel="canonical"');
    expect(res.text).not.toContain('application/ld+json');
    expect(res.text).toContain('<!-- SEO:BODY:START --><!-- SEO:BODY:END -->');
  });

  it('returns HTTP 404 with noindex for unknown routes', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(res.text).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(res.text).not.toContain('rel="canonical"');
    expect(res.text).not.toContain('application/ld+json');
  });

  it('injects safe, escaped OG previews for shared wishlists while keeping them noindex', async () => {
    const res = await request(app).get('/l/ValidShareToken123456');
    expect(res.status).toBe(200);
    expect(sharedLookup).toHaveBeenCalledWith('ValidShareToken123456');
    expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(res.text).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(res.text).toContain('Alex&#39;s Birthday &lt;Wish&gt; &amp; List — Gimmie Gifts');
    expect(res.text).toContain('3 gift ideas');
    expect(res.text).not.toContain('rel="canonical"');
  });
});

describe('injectSeoIntoHtml with $ in list names', () => {
  it('does not expand replacement patterns', async () => {
    const { injectSeoIntoHtml } = await import('../src/seo/seo.js');
    const html = '<html><head><!-- SEO:START -->old<!-- SEO:END --></head><body>B</body></html>';
    const out = injectSeoIntoHtml(html, '/l/abc', 'https://x.com', { name: "Mom's $' $& list", itemCount: 1 }).html;
    expect(out.match(/SEO:START/g)).toHaveLength(1);
    expect(out).toContain("$&#39; $&amp; list");
  });
});
