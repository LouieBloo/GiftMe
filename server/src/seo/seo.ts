import mongoose from 'mongoose';
import {
  SEO_SITE,
  INDEXABLE_ROUTES,
  normalizeOrigin,
  resolveRouteSeo,
  buildSiteJsonLd,
  type SeoRouteConfig
} from '@giftme/shared';
import List from '../models/wishlist.js';
import { SHARE_TOKEN_PATTERN } from '../lib/share-token.js';

export interface SharedListPreview {
  name: string;
  ownerName?: string;
  itemCount: number;
}

export type SharedListLookup = (token: string) => Promise<SharedListPreview | null>;

const AI_SEARCH_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'Applebot'
];

const AI_TRAINING_BOTS = [
  'GPTBot',
  'Google-Extended',
  'CCBot',
  'Bytespider',
  'ClaudeBot',
  'Applebot-Extended',
  'Meta-ExternalAgent',
  'Amazonbot'
];

const PRIVATE_DISALLOW_PATHS = [
  '/api/',
  '/home$',
  '/home/',
  '/items/',
  '/engagement/',
  '/reset-password/'
];

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Escapes `<` so embedded JSON-LD can never break out of a `<script>` tag. */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildRobotsTxt(origin?: string): string {
  const base = normalizeOrigin(origin);
  const disallowLines = PRIVATE_DISALLOW_PATHS.map(p => `Disallow: ${p}`).join('\n');

  const lines: string[] = [
    '# Gimmie Gifts robots.txt',
    `# AI documentation: ${base}/llms.txt`,
    '',
    '# Traditional search engines',
    'User-agent: *',
    'Allow: /',
    disallowLines,
    '',
    '# AI search & citation bots (allowed on public pages)',
    ...AI_SEARCH_BOTS.flatMap(bot => [
      `User-agent: ${bot}`,
      'Allow: /',
      disallowLines,
      ''
    ]),
    '# AI training-only crawlers (disallowed)',
    ...AI_TRAINING_BOTS.flatMap(bot => [
      `User-agent: ${bot}`,
      'Disallow: /',
      ''
    ]),
    `Sitemap: ${base}/sitemap.xml`,
    ''
  ];

  return lines.join('\n');
}

export function buildSitemapXml(origin?: string): string {
  const base = normalizeOrigin(origin);
  const urls = INDEXABLE_ROUTES.map(route => {
    const loc = route.path === '/' ? `${base}/` : `${base}${route.path}`;
    return [
      '  <url>',
      `    <loc>${escapeHtml(loc)}</loc>`,
      `    <changefreq>${route.changefreq}</changefreq>`,
      `    <priority>${route.priority}</priority>`,
      '  </url>'
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    ''
  ].join('\n');
}

export function buildLlmsTxt(origin?: string): string {
  const base = normalizeOrigin(origin);
  return [
    `# ${SEO_SITE.name}`,
    '',
    `> ${SEO_SITE.defaultDescription}`,
    '',
    '## Public Pages',
    `- [Home](${base}/): Overview of Gimmie Gifts, the forever-free gift registry and wishlist app.`,
    `- [Create & Manage Wishlists](${base}/wishlists): Start creating a free wishlist or browse your lists.`,
    `- [Contact Us](${base}/contact): Reach the Gimmie Gifts team at ${SEO_SITE.contactEmail}.`,
    '',
    '## Key Features',
    ...SEO_SITE.features.map(f => `- ${f}`),
    '',
    '## Privacy & Indexing Policy',
    '- Shared wishlist links (`/l/<token>`) are unlisted (`noindex, nofollow`) and never expose delivery addresses until a gift is claimed.',
    '- Authenticated user pages (`/home`, `/wishlists/<id>`, `/items/claimed`, `/engagement/wishlists`) are private (`noindex, nofollow`).',
    '',
    '## Full Documentation',
    `- [Full Reference](${base}/llms-full.txt): Detailed product overview, workflows, and FAQ.`,
    ''
  ].join('\n');
}

export function buildLlmsFullTxt(origin?: string): string {
  const base = normalizeOrigin(origin);
  return [
    `# ${SEO_SITE.name} — Complete Product Reference`,
    '',
    `> ${SEO_SITE.defaultDescription}`,
    '',
    `Website: ${base}`,
    `Contact: ${SEO_SITE.contactEmail}`,
    'Pricing: Free forever ($0 USD, no subscriptions, no hidden fees)',
    '',
    '## What Gimmie Gifts Does',
    'Gimmie Gifts is a web-based gift registry and wishlist application for birthdays, weddings, baby showers, holidays, and everyday gifting.',
    'List owners can add gifts from any online or local store with custom icons, descriptions, and optional product URLs, then share a private link with friends and family.',
    '',
    '## Core Capabilities',
    ...SEO_SITE.features.map(f => `- ${f}`),
    '',
    '## How Sharing & Claiming Works',
    '1. A list owner creates a wishlist and adds desired items (name, optional description, icon, optional URL, optional event finish date, optional delivery address).',
    '2. When ready, the owner switches the list from Draft to Public (link-shared) and shares the generated `/l/<token>` URL.',
    '3. Friends open the link—no account required—and can claim a gift so nobody buys duplicates.',
    '4. Surprise protection hides who claimed each gift from the list owner.',
    '5. If the owner added a delivery address, it remains hidden until a visitor claims a gift on that list.',
    '6. Visitors with an account can subscribe to a list to receive email alerts when new items are added, and track their claimed gifts under Claimed Gifts.',
    '',
    '## Frequently Asked Questions',
    '',
    '### Is Gimmie Gifts really free?',
    'Yes. Gimmie Gifts is forever free to create wishlists, add items from any store, and share with friends and family.',
    '',
    '### Do friends need an account to view a wishlist or claim a gift?',
    'No. Anyone with a private share link can view the wishlist and claim a gift as a guest without creating an account.',
    '',
    '### Is my delivery address kept private?',
    'Yes. Delivery addresses are hidden from visitors until they claim a gift from the list, and are never included in page metadata or search indexes.',
    '',
    '### Can I add gifts from any store?',
    'Yes. You can add items from any online retailer or local shop with custom descriptions and optional links.',
    '',
    '## Public URLs',
    `- ${base}/ — Landing page`,
    `- ${base}/wishlists — Create and manage wishlists`,
    `- ${base}/contact — Contact information`,
    `- ${base}/sitemap.xml — XML sitemap`,
    `- ${base}/robots.txt — Crawler policy`,
    ''
  ].join('\n');
}

/**
 * Safely fetches minimal preview metadata for a link-shared wishlist.
 * Never returns delivery addresses, claimers, or draft lists.
 */
export async function lookupSharedListPreview(token: string): Promise<SharedListPreview | null> {
  if (!SHARE_TOKEN_PATTERN.test(token)) return null;
  if (mongoose.connection.readyState !== 1) return null;

  try {
    const doc = await List.findOne({ shareToken: token, visibility: 'link' })
      .select('name owner items')
      .populate('owner', { name: 1 })
      .lean() as { name?: string; owner?: { name?: string }; items?: unknown[] } | null;

    if (!doc) return null;

    return {
      name: (doc.name || 'Shared Wishlist').trim(),
      ownerName: doc.owner?.name?.trim() || undefined,
      itemCount: Array.isArray(doc.items) ? doc.items.length : 0
    };
  } catch {
    return null;
  }
}

export function extractSharedToken(pathname: string): string | null {
  const clean = (pathname || '/').split(/[?#]/)[0].replace(/\/+$/, '');
  const match = clean.match(/^\/l\/([^/]+)$/);
  return match ? match[1] : null;
}

function buildHeadTags(
  route: SeoRouteConfig,
  origin: string,
  pathname: string,
  sharedPreview?: SharedListPreview | null
): string {
  const base = normalizeOrigin(origin);
  const ogImage = `${base}${SEO_SITE.ogImagePath}`;

  let title = route.title;
  let description = route.description;

  if (sharedPreview) {
    const ownerPrefix = sharedPreview.ownerName ? `${sharedPreview.ownerName}'s ` : '';
    title = `${ownerPrefix}${sharedPreview.name} — ${SEO_SITE.name}`;
    const itemLabel = sharedPreview.itemCount === 1 ? '1 gift idea' : `${sharedPreview.itemCount} gift ideas`;
    description = sharedPreview.itemCount > 0
      ? `View ${ownerPrefix}${sharedPreview.name} on ${SEO_SITE.name} (${itemLabel}). Claim a gift without creating an account.`
      : `View ${ownerPrefix}${sharedPreview.name} on ${SEO_SITE.name}. Claim gifts without creating an account.`;
  }

  const robots = route.indexable
    ? 'index, follow, max-image-preview:large, max-snippet:-1'
    : 'noindex, nofollow';

  const canonicalUrl = route.path === '/' ? `${base}/` : `${base}${route.path}`;
  const ogUrl = pathname === '/' ? `${base}/` : `${base}${pathname.split(/[?#]/)[0]}`;

  const tags: string[] = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<meta name="robots" content="${robots}">`
  ];

  if (route.indexable) {
    tags.push(`<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`);
  }

  tags.push(
    `<meta property="og:site_name" content="${escapeHtml(SEO_SITE.name)}">`,
    `<meta property="og:type" content="${route.ogType || 'website'}">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${escapeHtml(ogUrl)}">`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}">`,
    `<meta property="og:image:width" content="${SEO_SITE.ogImageWidth}">`,
    `<meta property="og:image:height" content="${SEO_SITE.ogImageHeight}">`,
    `<meta property="og:image:alt" content="${escapeHtml(SEO_SITE.ogImageAlt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}">`,
    `<meta name="twitter:image:alt" content="${escapeHtml(SEO_SITE.ogImageAlt)}">`
  );

  if (route.indexable) {
    const jsonLd = buildSiteJsonLd(base, pathname);
    tags.push(`<script type="application/ld+json">${serializeJsonLd(jsonLd)}</script>`);
  }

  return tags.join('\n  ');
}

const SEO_MARKER_RE = /<!--\s*SEO:START\s*-->[\s\S]*?<!--\s*SEO:END\s*-->/;
const SEO_BODY_MARKER_RE = /<!--\s*SEO:BODY:START\s*-->[\s\S]*?<!--\s*SEO:BODY:END\s*-->/;

/**
 * Builds semantic HTML fallback content for public indexable routes so non-JS crawlers
 * (including AI search bots) see meaningful page content. Replaced by Angular on bootstrap.
 */
function buildBodyFallback(route: SeoRouteConfig, pathname: string): string {
  if (!route.indexable) return '';

  const clean = (pathname || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const featureItems = SEO_SITE.features.map(f => `<li>${escapeHtml(f)}</li>`).join('');

  if (clean === '/contact') {
    return [
      '<main style="max-width:640px;margin:2rem auto;padding:1rem;font-family:Roboto,sans-serif;color:#4c4c4c;text-align:center;">',
      '<h1>Contact Us</h1>',
      `<p>${escapeHtml(route.description)}</p>`,
      `<p>Email us at <a href="mailto:${escapeHtml(SEO_SITE.contactEmail)}">${escapeHtml(SEO_SITE.contactEmail)}</a>.</p>`,
      '<nav aria-label="Site navigation"><a href="/">Home</a> · <a href="/wishlists">Create a Wishlist</a></nav>',
      '</main>'
    ].join('');
  }

  if (clean === '/wishlists') {
    return [
      '<main style="max-width:640px;margin:2rem auto;padding:1rem;font-family:Roboto,sans-serif;color:#4c4c4c;">',
      '<h1>Create &amp; Manage Free Wishlists</h1>',
      `<p>${escapeHtml(route.description)}</p>`,
      `<ul>${featureItems}</ul>`,
      '<nav aria-label="Site navigation"><a href="/">Home</a> · <a href="/contact">Contact Us</a></nav>',
      '</main>'
    ].join('');
  }

  return [
    '<main style="max-width:640px;margin:2rem auto;padding:1rem;font-family:Roboto,sans-serif;color:#4c4c4c;text-align:center;">',
    '<img src="/assets/img/branding/gimmie-gifts-gift-registry.png" alt="Gimmie Gifts - Free Gift Registry" width="1018" height="380" style="max-width:100%;height:auto;max-height:200px;">',
    '<h1>The Forever Free Gift Registry</h1>',
    `<p>${escapeHtml(SEO_SITE.defaultDescription)}</p>`,
    `<ul style="text-align:left;display:inline-block;">${featureItems}</ul>`,
    '<section><h2>Always Free</h2><p><a href="/wishlists">Let&#39;s go — Create a free wishlist</a></p></section>',
    '<nav aria-label="Site navigation"><a href="/wishlists">Wishlists</a> · <a href="/contact">Contact Us</a> · <a href="/llms.txt">Product Overview</a></nav>',
    '</main>'
  ].join('');
}

/**
 * Injects route-specific SEO, Open Graph, Twitter, robots, JSON-LD tags, and non-JS body fallback into index.html.
 * If the HTML does not contain a `</head>` tag (e.g. minimal test stubs), returns it unchanged.
 */
export function injectSeoIntoHtml(
  html: string,
  pathname: string,
  origin?: string,
  sharedPreview?: SharedListPreview | null
): { html: string; indexable: boolean; status: number } {
  const route = resolveRouteSeo(pathname);
  const status = route.notFound ? 404 : 200;
  if (!html.includes('</head>')) {
    return { html, indexable: route.indexable, status };
  }

  const headTags = buildHeadTags(route, normalizeOrigin(origin), pathname, sharedPreview);
  const block = `<!-- SEO:START -->\n  ${headTags}\n  <!-- SEO:END -->`;

  let updated = SEO_MARKER_RE.test(html)
    ? html.replace(SEO_MARKER_RE, () => block)
    : html.replace('</head>', () => `  ${block}\n</head>`);

  if (SEO_BODY_MARKER_RE.test(updated)) {
    const bodyFallback = buildBodyFallback(route, pathname);
    updated = updated.replace(SEO_BODY_MARKER_RE, () => `<!-- SEO:BODY:START -->${bodyFallback}<!-- SEO:BODY:END -->`);
  }

  return { html: updated, indexable: route.indexable, status };
}
