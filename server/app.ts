import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import config from './config/main-app-config.js';
import router from './routes/router.js';
import {
  buildRobotsTxt,
  buildSitemapXml,
  buildLlmsTxt,
  buildLlmsFullTxt,
  extractSharedToken,
  injectSeoIntoHtml,
  lookupSharedListPreview,
  type SharedListLookup
} from './src/seo/seo.js';
import { logError } from './src/lib/logger.js';

export interface CreateAppOptions {
  sharedListLookup?: SharedListLookup;
}

/** Explicit origins if configured; otherwise open in development and same-origin only in production. */
function corsOptions() {
  if (config.corsOrigins.length) return { origin: config.corsOrigins };
  return config.env === 'production' ? { origin: false } : undefined;
}

/** Builds the express app. Has no side effects (no DB / queue connections) so it can be tested directly. */
export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const lookupShared = options.sharedListLookup ?? lookupSharedListPreview;

  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');

  if (config.env !== 'test') app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));

  // Never index API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
  app.use('/api', helmet(), cors(corsOptions()), express.json(), router);

  // anything under /api that fell through the router
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { message: 'Not Found' }, status: 404 });
  });

  // Search engine & AI discovery endpoints
  const seoCacheControl = config.env === 'production' ? 'public, max-age=3600' : 'no-cache';
  app.get('/robots.txt', (_req, res) => {
    res.setHeader('Cache-Control', seoCacheControl);
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt(config.clientUrl));
  });
  app.get('/sitemap.xml', (_req, res) => {
    res.setHeader('Cache-Control', seoCacheControl);
    res.type('application/xml; charset=utf-8').send(buildSitemapXml(config.clientUrl));
  });
  app.get('/llms.txt', (_req, res) => {
    res.setHeader('Cache-Control', seoCacheControl);
    res.type('text/markdown; charset=utf-8').send(buildLlmsTxt(config.clientUrl));
  });
  app.get('/llms-full.txt', (_req, res) => {
    res.setHeader('Cache-Control', seoCacheControl);
    res.type('text/markdown; charset=utf-8').send(buildLlmsFullTxt(config.clientUrl));
  });

  // Optionally serve the built Angular app (STATIC_DIR) from the same origin, with SPA fallback to index.html.
  if (config.staticDir) {
    const indexHtmlPath = path.resolve(config.staticDir, 'index.html');
    let cachedIndexHtml: string | null = null;
    const readIndexHtml = () => {
      if (config.env === 'production' && cachedIndexHtml !== null) return cachedIndexHtml;
      const content = fs.readFileSync(indexHtmlPath, 'utf8');
      if (config.env === 'production') cachedIndexHtml = content;
      return content;
    };

    // The default CSP blocks the inline handlers/styles Angular's build emits, so the static side uses helmet without it.
    app.use(helmet({ contentSecurityPolicy: false }));
    app.use(express.static(config.staticDir, { index: false, maxAge: config.env === 'production' ? '1h' : 0 }));
    app.get('/{*splat}', async (req, res, next) => {
      try {
        const token = extractSharedToken(req.path);
        const sharedPreview = token ? await lookupShared(token) : null;
        const { html, indexable, status } = injectSeoIntoHtml(readIndexHtml(), req.path, config.clientUrl, sharedPreview);
        if (!indexable) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        res.setHeader('Cache-Control', 'no-cache');
        res.status(status).type('text/html; charset=utf-8').send(html);
      } catch (err) {
        next(err);
      }
    });
  }

  app.use((_req, res) => {
    res.status(404).json({ error: { message: 'Not Found' }, status: 404 });
  });

  // express identifies error handlers by their 4 arguments
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) logError('http', err, { req, status });
    res.status(status).json({
      error: status >= 500
        ? { message: 'Internal server error' }
        : { name: err.name, message: err.message, code: err.code },
      status
    });
  });

  return app;
}

export default createApp();
