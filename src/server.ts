import { createApp } from './app';
import { env } from './config/env';
import { connectPrisma, prisma } from './db/prisma';
import { logger } from './lib/logger';
import { getRedisClient } from './lib/redis';
import { initSentry } from './lib/sentry';
import { closeEmailQueue, initEmailQueue } from './queues/email.queue';

const bootstrap = async (): Promise<void> => {
  initSentry();
  await connectPrisma();
  getRedisClient();
  await initEmailQueue();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`Server running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    logger.info(`Swagger Docs: http://localhost:${env.PORT}/api-docs`);
    logger.info(`Google OAuth (Better Auth): http://localhost:${env.PORT}/api/oauth`);
    logger.info(`Prometheus Metrics: http://localhost:${env.PORT}/metrics`);
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully...');
    server.close(async () => {
      await closeEmailQueue();
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
};

void bootstrap();
