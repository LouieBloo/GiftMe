import express from 'express';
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
  app.use(helmet());
  app.use(cors(config.corsOrigins.length ? { origin: config.corsOrigins } : undefined));
  app.use(express.json());

  app.use('/', router);

  // anything that fell through the router
  app.use((req, res) => {
    res.status(404).json({ error: { message: 'Not Found' }, status: 404 });
  });

  // eslint-disable-next-line no-unused-vars -- express identifies error handlers by their 4 arguments
  app.use((err, req, res, next) => {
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
