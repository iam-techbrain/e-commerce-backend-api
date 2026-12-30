import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { env } from '../config/env';
import { logger } from '../lib/logger';

const pool = new Pool({
  connectionString: env.DATABASE_URL
});

const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({
  adapter
});

export const connectPrisma = async (): Promise<void> => {
  try {
    await prisma.$connect();
    logger.info('Prisma connected to PostgreSQL via @prisma/adapter-pg');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.warn({ err: message }, 'PostgreSQL connection unavailable (check DATABASE_URL)');
  }
};
