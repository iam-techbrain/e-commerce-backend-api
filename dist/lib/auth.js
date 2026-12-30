"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auth = void 0;
const better_auth_1 = require("better-auth");
const prisma_1 = require("better-auth/adapters/prisma");
const prisma_2 = require("../db/prisma");
const env_1 = require("../config/env");
exports.auth = (0, better_auth_1.betterAuth)({
    basePath: '/api/oauth',
    secret: env_1.env.BETTER_AUTH_SECRET,
    baseURL: env_1.env.BETTER_AUTH_URL,
    database: (0, prisma_1.prismaAdapter)(prisma_2.prisma, {
        provider: 'postgresql'
    }),
    emailAndPassword: {
        enabled: true
    },
    ...(env_1.env.GOOGLE_CLIENT_ID && env_1.env.GOOGLE_CLIENT_SECRET
        ? {
            socialProviders: {
                google: {
                    clientId: env_1.env.GOOGLE_CLIENT_ID,
                    clientSecret: env_1.env.GOOGLE_CLIENT_SECRET
                }
            }
        }
        : {}),
    user: {
        additionalFields: {
            username: { type: 'string', required: false },
            phone: { type: 'string', required: false },
            role: { type: 'string', required: false, defaultValue: 'CUSTOMER' },
            gender: { type: 'string', required: false, defaultValue: 'male' },
            avatar: { type: 'string', required: false }
        }
    }
});
//# sourceMappingURL=auth.js.map