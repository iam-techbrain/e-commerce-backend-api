import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { rateLimit } from 'express-rate-limit';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { toNodeHandler } from 'better-auth/node';

import { env } from './config/env';
import { auth } from './lib/auth';
import { httpLogger } from './lib/logger';
import { metricsMiddleware, register } from './lib/metrics';
import { errorHandler } from './middleware/error.middleware';
import { registerRoutes } from './routes';
import { formatResponse } from './utils/response';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const swaggerSpec = require('../app/config/swagger.config');

export const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers, CORS & gzip compression
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(compression());

  // Structured logging & Prometheus metrics
  app.use(httpLogger);
  app.use(metricsMiddleware);

  // Better Auth (Google OAuth & Session endpoints) — mounted before express.json()
  app.all('/api/oauth/*', toNodeHandler(auth));

  // Rate limiting
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false
  });
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth', authLimiter);

  // Body parsers & static assets
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(express.static(path.join(process.cwd(), 'public')));

  // Swagger & Prometheus Metrics
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/metrics', async (_req, res) => {
    res.setHeader('Content-Type', register.contentType);
    res.send(await register.metrics());
  });

  app.get('/', (_req, res) => {
    res.json(
      formatResponse(true, 'Welcome to Enterprise SaaS E-Commerce Production API', {
        documentation: '/api-docs',
        oauthBasePath: '/api/oauth',
        metrics: '/metrics',
        environment: env.NODE_ENV,
        version: '2.0.0'
      })
    );
  });

  app.get('/health', (_req, res) => {
    res.status(200).json(
      formatResponse(true, 'Server is healthy', {
        status: 'ok',
        timestamp: new Date().toISOString()
      })
    );
  });

  if (env.NODE_ENV !== 'production') {
    app.get('/debug-sentry', (_req, _res) => {
      throw new Error('My first Sentry error!');
    });
  }

  registerRoutes(app);

  // 404 Fallback
  app.use((req, res) => {
    res
      .status(404)
      .json(formatResponse(false, 'Endpoint Not Found', null, `Endpoint Not Found: ${req.method} ${req.originalUrl}`));
  });

  app.use(errorHandler);
  return app;
};
