import { Queue, Worker } from 'bullmq';
import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { getRedisClient, isRedisReady } from '../lib/redis';

export interface EmailJobPayload {
  type: 'ORDER_CONFIRMATION' | 'ORDER_STATUS_UPDATE';
  toEmail: string;
  orderNumber: string;
  finalAmount?: number;
  paymentStatus?: string;
  orderStatus?: string;
}

const transporter =
  env.SMTP_USER && env.SMTP_PASS
    ? env.SMTP_HOST
      ? nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: env.SMTP_PORT,
          secure: env.SMTP_PORT === 465,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }
        })
      : nodemailer.createTransport({
          service: 'gmail',
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }
        })
    : null;

const processEmailJob = async (payload: EmailJobPayload): Promise<void> => {
  const subject =
    payload.type === 'ORDER_CONFIRMATION'
      ? `Order Confirmation #${payload.orderNumber}`
      : `Order #${payload.orderNumber} Status Update: ${payload.orderStatus}`;

  const html =
    payload.type === 'ORDER_CONFIRMATION'
      ? `<p>Thank you for your order <strong>#${payload.orderNumber}</strong>.</p><p>Total: ₹${payload.finalAmount}</p><p>Payment: ${payload.paymentStatus}</p>`
      : `<p>Your order <strong>#${payload.orderNumber}</strong> status is now <strong>${payload.orderStatus}</strong>.</p>`;

  if (transporter) {
    await transporter.sendMail({
      from: `"SaaS E-Commerce" <${env.SUPPORT_EMAIL}>`,
      to: payload.toEmail,
      subject,
      html
    });
  }
  logger.info({ to: payload.toEmail, subject }, 'Email notification processed');
};

let emailQueue: Queue<EmailJobPayload> | null = null;
let emailWorker: Worker<EmailJobPayload> | null = null;

export const initEmailQueue = async (): Promise<void> => {
  const redis = getRedisClient();
  if (!redis || !env.REDIS_URL) return;

  try {
    const info = await redis.info('server');
    const match = info.match(/redis_version:(\d+)\.(\d+)\.(\d+)/);
    if (match) {
      const major = Number(match[1]);
      if (major < 5) {
        logger.warn(
          { redisVersion: `${match[1]}.${match[2]}.${match[3]}` },
          'BullMQ requires Redis >= 5.0.0. Using direct email fallback while ioredis caching stays active.'
        );
        return;
      }
    }
  } catch {
    return;
  }

  emailQueue = new Queue<EmailJobPayload>('email-notifications', {
    connection: { url: env.REDIS_URL }
  });
  emailQueue.on('error', (err) => {
    logger.warn({ err: err.message }, 'BullMQ queue error');
  });

  emailWorker = new Worker<EmailJobPayload>(
    'email-notifications',
    async (job) => {
      await processEmailJob(job.data);
    },
    { connection: { url: env.REDIS_URL } }
  );

  emailWorker.on('error', (err) => {
    logger.warn({ err: err.message }, 'BullMQ worker error');
  });

  emailWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'Email queue job failed');
  });
};

export const enqueueEmail = async (payload: EmailJobPayload): Promise<void> => {
  if (emailQueue && isRedisReady()) {
    await emailQueue.add(payload.type, payload, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 }
    });
    return;
  }
  await processEmailJob(payload);
};

export const closeEmailQueue = async (): Promise<void> => {
  await emailWorker?.close();
  await emailQueue?.close();
};
