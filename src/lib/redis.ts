import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from './logger';

let redisClient: Redis | null = null;
let redisReady = false;

export const getRedisClient = (): Redis | null => {
  if (!env.REDIS_URL) {
    return null;
  }

  if (!redisClient) {
    redisClient = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 500, 2000))
    });

    redisClient.on('ready', () => {
      redisReady = true;
      logger.info('Redis connected');
    });

    redisClient.on('error', (err) => {
      redisReady = false;
      logger.warn({ err: err.message }, 'Redis unavailable; caching will fall back to DB');
    });

    redisClient.connect().catch(() => {
      redisReady = false;
    });
  }

  return redisClient;
};

export const isRedisReady = (): boolean => redisReady;

export const cacheGet = async <T>(key: string): Promise<T | null> => {
  if (!redisReady || !redisClient) return null;
  try {
    const raw = await redisClient.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

export const cacheSet = async (key: string, value: unknown, ttlSeconds = 120): Promise<void> => {
  if (!redisReady || !redisClient) return;
  try {
    await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Ignore cache write errors
  }
};

export const cacheDelByPrefix = async (prefix: string): Promise<void> => {
  if (!redisReady || !redisClient) return;
  try {
    const keys = await redisClient.keys(`${prefix}*`);
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }
  } catch {
    // Ignore cache invalidation errors
  }
};
