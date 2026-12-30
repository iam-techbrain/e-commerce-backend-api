import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { prisma } from '../db/prisma';
import { env } from '../config/env';

export const auth = betterAuth({
  basePath: '/api/oauth',
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: prismaAdapter(prisma, {
    provider: 'postgresql'
  }),
  emailAndPassword: {
    enabled: true
  },
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? {
        socialProviders: {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET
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
