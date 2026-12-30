"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectPrisma = exports.prisma = void 0;
const client_1 = require("@prisma/client");
const adapter_pg_1 = require("@prisma/adapter-pg");
const pg_1 = require("pg");
const env_1 = require("../config/env");
const logger_1 = require("../lib/logger");
const pool = new pg_1.Pool({
    connectionString: env_1.env.DATABASE_URL
});
const adapter = new adapter_pg_1.PrismaPg(pool);
exports.prisma = new client_1.PrismaClient({
    adapter
});
const connectPrisma = async () => {
    try {
        await exports.prisma.$connect();
        logger_1.logger.info('Prisma connected to PostgreSQL via @prisma/adapter-pg');
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logger_1.logger.warn({ err: message }, 'PostgreSQL connection unavailable (check DATABASE_URL)');
    }
};
exports.connectPrisma = connectPrisma;
//# sourceMappingURL=prisma.js.map