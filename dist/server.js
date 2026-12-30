"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const env_1 = require("./config/env");
const prisma_1 = require("./db/prisma");
const logger_1 = require("./lib/logger");
const redis_1 = require("./lib/redis");
const sentry_1 = require("./lib/sentry");
const email_queue_1 = require("./queues/email.queue");
const bootstrap = async () => {
    (0, sentry_1.initSentry)();
    await (0, prisma_1.connectPrisma)();
    (0, redis_1.getRedisClient)();
    await (0, email_queue_1.initEmailQueue)();
    const app = (0, app_1.createApp)();
    const server = app.listen(env_1.env.PORT, () => {
        logger_1.logger.info(`Server running on http://localhost:${env_1.env.PORT} (${env_1.env.NODE_ENV})`);
        logger_1.logger.info(`Swagger Docs: http://localhost:${env_1.env.PORT}/api-docs`);
        logger_1.logger.info(`Google OAuth (Better Auth): http://localhost:${env_1.env.PORT}/api/oauth`);
        logger_1.logger.info(`Prometheus Metrics: http://localhost:${env_1.env.PORT}/metrics`);
    });
    const shutdown = async (signal) => {
        logger_1.logger.info({ signal }, 'Shutting down gracefully...');
        server.close(async () => {
            await (0, email_queue_1.closeEmailQueue)();
            await prisma_1.prisma.$disconnect();
            process.exit(0);
        });
    };
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
    process.on('SIGINT', () => void shutdown('SIGINT'));
};
void bootstrap();
//# sourceMappingURL=server.js.map