import type { NextFunction, Request, Response } from 'express';
import { isHttpError } from 'http-errors';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { captureError } from '../lib/sentry';
import { formatResponse } from '../utils/response';

export const errorHandler = (
  err: Error & { status?: number; statusCode?: number },
  req: Request,
  res: Response,
  _next: NextFunction
): Response => {
  const statusCode = isHttpError(err)
    ? err.statusCode
    : err.status || (res.statusCode !== 200 ? res.statusCode : 500);

  if (statusCode >= 500) {
    logger.error({ err: err.stack || err.message, route: req.originalUrl }, 'Unhandled server error');
    captureError(err);
  } else {
    logger.warn({ err: err.message, route: req.originalUrl, statusCode }, 'Client request error');
  }

  return res
    .status(statusCode)
    .json(
      formatResponse(
        false,
        err.message || 'Internal Server Error',
        null,
        env.NODE_ENV === 'development' ? err.stack : undefined
      )
    );
};
