"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.closeEmailQueue = exports.enqueueEmail = exports.initEmailQueue = void 0;
const bullmq_1 = require("bullmq");
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_1 = require("../config/env");
const logger_1 = require("../lib/logger");
const redis_1 = require("../lib/redis");
const transporter = env_1.env.SMTP_USER && env_1.env.SMTP_PASS
    ? env_1.env.SMTP_HOST
        ? nodemailer_1.default.createTransport({
            host: env_1.env.SMTP_HOST,
            port: env_1.env.SMTP_PORT,
            secure: env_1.env.SMTP_PORT === 465,
            auth: { user: env_1.env.SMTP_USER, pass: env_1.env.SMTP_PASS }
        })
        : nodemailer_1.default.createTransport({
            service: 'gmail',
            auth: { user: env_1.env.SMTP_USER, pass: env_1.env.SMTP_PASS }
        })
    : null;
const processEmailJob = async (payload) => {
    const subject = payload.type === 'ORDER_CONFIRMATION'
        ? `Order Confirmation #${payload.orderNumber}`
        : `Order #${payload.orderNumber} Status Update: ${payload.orderStatus}`;
    const html = payload.type === 'ORDER_CONFIRMATION'
        ? `<p>Thank you for your order <strong>#${payload.orderNumber}</strong>.</p><p>Total: ₹${payload.finalAmount}</p><p>Payment: ${payload.paymentStatus}</p>`
        : `<p>Your order <strong>#${payload.orderNumber}</strong> status is now <strong>${payload.orderStatus}</strong>.</p>`;
    if (transporter) {
        await transporter.sendMail({
            from: `"SaaS E-Commerce" <${env_1.env.SUPPORT_EMAIL}>`,
            to: payload.toEmail,
            subject,
            html
        });
    }
    logger_1.logger.info({ to: payload.toEmail, subject }, 'Email notification processed');
};
let emailQueue = null;
let emailWorker = null;
const initEmailQueue = async () => {
    const redis = (0, redis_1.getRedisClient)();
    if (!redis || !env_1.env.REDIS_URL)
        return;
    try {
        const info = await redis.info('server');
        const match = info.match(/redis_version:(\d+)\.(\d+)\.(\d+)/);
        if (match) {
            const major = Number(match[1]);
            if (major < 5) {
                logger_1.logger.warn({ redisVersion: `${match[1]}.${match[2]}.${match[3]}` }, 'BullMQ requires Redis >= 5.0.0. Using direct email fallback while ioredis caching stays active.');
                return;
            }
        }
    }
    catch {
        return;
    }
    emailQueue = new bullmq_1.Queue('email-notifications', {
        connection: { url: env_1.env.REDIS_URL }
    });
    emailQueue.on('error', (err) => {
        logger_1.logger.warn({ err: err.message }, 'BullMQ queue error');
    });
    emailWorker = new bullmq_1.Worker('email-notifications', async (job) => {
        await processEmailJob(job.data);
    }, { connection: { url: env_1.env.REDIS_URL } });
    emailWorker.on('error', (err) => {
        logger_1.logger.warn({ err: err.message }, 'BullMQ worker error');
    });
    emailWorker.on('failed', (job, err) => {
        logger_1.logger.error({ jobId: job?.id, err: err.message }, 'Email queue job failed');
    });
};
exports.initEmailQueue = initEmailQueue;
const enqueueEmail = async (payload) => {
    if (emailQueue && (0, redis_1.isRedisReady)()) {
        await emailQueue.add(payload.type, payload, {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 }
        });
        return;
    }
    await processEmailJob(payload);
};
exports.enqueueEmail = enqueueEmail;
const closeEmailQueue = async () => {
    await emailWorker?.close();
    await emailQueue?.close();
};
exports.closeEmailQueue = closeEmailQueue;
//# sourceMappingURL=email.queue.js.map