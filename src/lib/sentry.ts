import * as Sentry from '@sentry/node';
import { env } from '../config/env';
import { logger } from './logger';

let sentryEnabled = false;

export const initSentry = (): void => {
  if (!env.SENTRY_DSN) {
    return;
  }

  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    tracesSampleRate: env.NODE_ENV === 'production' ? 0.2 : 1.0
  });
  sentryEnabled = true;
  logger.info('Sentry error monitoring initialized');
};

export const captureError = (err: unknown): void => {
  if (sentryEnabled) {
    Sentry.captureException(err);
  }
};
