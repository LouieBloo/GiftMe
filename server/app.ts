import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import config from './config/main-app-config.js';
import router from './routes/router.js';

/** Builds the express app. Has no side effects (no DB / queue connections) so it can be tested directly. */
export function createApp() {
  const app = express();

  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');

  if (config.env !== 'test') app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));
  app.use('/api', helmet(), cors(config.corsOrigins.length ? { origin: config.corsOrigins } : undefined), express.json(), router);

  // anything under /api that fell through the router
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { message: 'Not Found' }, status: 404 });
  });

  // Optionally serve the built Angular app (STATIC_DIR) from the same origin, with SPA fallback to index.html.
  if (config.staticDir) {
    const indexHtml = path.resolve(config.staticDir, 'index.html');
    // The default CSP blocks the inline handlers/styles Angular's build emits, so the static side uses helmet without it.
    app.use(helmet({ contentSecurityPolicy: false }));
    app.use(express.static(config.staticDir, { index: false, maxAge: config.env === 'production' ? '1h' : 0 }));
    app.get('/{*splat}', (_req, res) => res.sendFile(indexHtml));
  }

  app.use((_req, res) => {
    res.status(404).json({ error: { message: 'Not Found' }, status: 404 });
  });

  // express identifies error handlers by their 4 arguments
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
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
