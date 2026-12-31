"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const zod_1 = require("zod");
dotenv_1.default.config();
const envSchema = zod_1.z.object({
    PORT: zod_1.z.coerce.number().int().positive().default(5000),
    NODE_ENV: zod_1.z.enum(['development', 'production', 'test']).default('development'),
    CORS_ORIGIN: zod_1.z.string().default('*'),
    LOG_LEVEL: zod_1.z.string().default('info'),
    DATABASE_URL: zod_1.z
        .string()
        .default('postgresql://postgres:postgres@localhost:5432/ecommerce_db?schema=public'),
    JWT_SECRET: zod_1.z.string().min(8).default('dev_jwt_secret_change_in_production'),
    JWT_EXPIRES_IN: zod_1.z.string().default('24h'),
    BETTER_AUTH_SECRET: zod_1.z.string().min(8).default('dev_better_auth_secret_32_chars_min'),
    BETTER_AUTH_URL: zod_1.z.string().default('http://localhost:5000'),
    GOOGLE_CLIENT_ID: zod_1.z.string().default(''),
    GOOGLE_CLIENT_SECRET: zod_1.z.string().default(''),
    REDIS_URL: zod_1.z.string().default(''),
    R2_ACCOUNT_ID: zod_1.z.string().default(''),
    R2_ACCESS_KEY_ID: zod_1.z.string().default(''),
    R2_SECRET_ACCESS_KEY: zod_1.z.string().default(''),
    R2_BUCKET_NAME: zod_1.z.string().default('ecommerce-uploads'),
    R2_PUBLIC_URL: zod_1.z.string().default(''),
    RAZORPAY_KEY_ID: zod_1.z.string().default(''),
    RAZORPAY_KEY_SECRET: zod_1.z.string().default(''),
    SUPPORT_EMAIL: zod_1.z.string().default('support@example.com'),
    SMTP_HOST: zod_1.z.string().default(''),
    SMTP_PORT: zod_1.z.coerce.number().int().positive().default(587),
    SMTP_USER: zod_1.z.string().default(''),
    SMTP_PASS: zod_1.z.string().default(''),
    SENTRY_DSN: zod_1.z.string().default('')
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
}
exports.env = parsed.data;
//# sourceMappingURL=env.js.map