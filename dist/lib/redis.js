"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cacheDelByPrefix = exports.cacheSet = exports.cacheGet = exports.isRedisReady = exports.getRedisClient = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const env_1 = require("../config/env");
const logger_1 = require("./logger");
let redisClient = null;
let redisReady = false;
const getRedisClient = () => {
    if (!env_1.env.REDIS_URL) {
        return null;
    }
    if (!redisClient) {
        redisClient = new ioredis_1.default(env_1.env.REDIS_URL, {
            lazyConnect: true,
            maxRetriesPerRequest: null,
            enableOfflineQueue: false,
            retryStrategy: (times) => (times > 3 ? null : Math.min(times * 500, 2000))
        });
        redisClient.on('ready', () => {
            redisReady = true;
            logger_1.logger.info('Redis connected');
        });
        redisClient.on('error', (err) => {
            redisReady = false;
            logger_1.logger.warn({ err: err.message }, 'Redis unavailable; caching will fall back to DB');
        });
        redisClient.connect().catch(() => {
            redisReady = false;
        });
    }
    return redisClient;
};
exports.getRedisClient = getRedisClient;
const isRedisReady = () => redisReady;
exports.isRedisReady = isRedisReady;
const cacheGet = async (key) => {
    if (!redisReady || !redisClient)
        return null;
    try {
        const raw = await redisClient.get(key);
        return raw ? JSON.parse(raw) : null;
    }
    catch {
        return null;
    }
};
exports.cacheGet = cacheGet;
const cacheSet = async (key, value, ttlSeconds = 120) => {
    if (!redisReady || !redisClient)
        return;
    try {
        await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    }
    catch {
        // Ignore cache write errors
    }
};
exports.cacheSet = cacheSet;
const cacheDelByPrefix = async (prefix) => {
    if (!redisReady || !redisClient)
        return;
    try {
        const keys = await redisClient.keys(`${prefix}*`);
        if (keys.length > 0) {
            await redisClient.del(...keys);
        }
    }
    catch {
        // Ignore cache invalidation errors
    }
};
exports.cacheDelByPrefix = cacheDelByPrefix;
//# sourceMappingURL=redis.js.map