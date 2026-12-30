# Enterprise SaaS E-Commerce Backend API (Production TypeScript)

Production-grade **TypeScript + Express.js** E-Commerce Backend API with **PostgreSQL (Prisma + `@prisma/adapter-pg`)**, **Better Auth (Google OAuth 2.0 + Sessions)**, **JWT + RBAC**, **Zod strict schema validation**, **Cloudflare R2 (`@aws-sdk/client-s3`)**, **Redis (`ioredis`) caching**, **BullMQ background queues**, **Razorpay checkout**, **PDFKit invoices**, **Swagger UI**, **Pino logging**, **Sentry error tracking**, and **Prometheus metrics**.

---

## 📦 Built-in Packages & Tech Stack

### Core Framework & Language
- **`express`** (`^4.19.2`) — REST API routing & middleware
- **`typescript`** (`^6.0.3`) & **`tsx`** (`^4.23.18`) — Strict TypeScript compilation & fast dev watch runner
- **`dotenv`** (`^16.4.5`) — Environment variable loading (validated with Zod)

### Database & ORM
- **`prisma`** & **`@prisma/client`** (`5.22.0`) — Relational schema, migrations & type-safe CRUD
- **`pg`** (`^8.23.1`) & **`@prisma/adapter-pg`** (`^5.22.0`) — PostgreSQL connection pooling & Prisma driver adapter

### Authentication & Security
- **`better-auth`** (`^1.7.32`) — Google OAuth 2.0 & session management (`/api/oauth/*`)
- **`jsonwebtoken`** (`^9.0.2`) & **`bcryptjs`** (`^2.4.3`) — JWT Bearer auth & password hashing + RBAC (`verifyToken`, `requireAdmin`)
- **`helmet`** (`^9.0.0`) — HTTP security headers
- **`cors`** (`^2.8.5`) — Cross-origin resource sharing
- **`express-rate-limit`** (`^8.7.6`) — Brute-force & API abuse protection

### Validation & Error Handling
- **`zod`** (`^4.6.7`) — Strict request body & environment schema validation (`.strict()`)
- **`http-errors`** (`^2.0.1`) — Standard HTTP error constructors
- **`express-async-errors`** (`^3.1.1`) — Automatic async route error forwarding

### Storage, Images, Caching & Queues
- **`multer`** (`^2.4.0`) & **`sharp`** (`^0.33.5`) — Multipart uploads & WebP image compression
- **`@aws-sdk/client-s3`** (`^3.1199.0`) — Cloudflare R2 S3-compatible object storage (with local disk fallback)
- **`ioredis`** (`^6.2.0`) — Redis caching with graceful DB fallback
- **`bullmq`** (`^6.9.8`) — Background job queue & worker for emails/notifications

### Payments, Documents, Emails & Utilities
- **`razorpay`** (`^2.9.8`) — Razorpay order creation & HMAC SHA256 payment verification
- **`pdfkit`** (`^0.20.2`) — Dynamic PDF invoice generation
- **`nodemailer`** (`^10.0.10`) — SMTP email notifications
- **`slugify`** (`^1.6.9`) — SEO-friendly URL slugs for products, categories, brands & attributes
- **`xlsx`** (`^0.18.5`) — Excel/CSV bulk catalog import support

### Logging, Monitoring & API Docs
- **`pino`** (`^10.4.0`) & **`pino-http`** (`^11.0.0`) — High-performance structured JSON logging
- **`@sentry/node`** (`^11.30.0`) — Production error monitoring
- **`prom-client`** (`^15.1.3`) — Prometheus metrics (`/metrics`)
- **`compression`** (`^1.8.2`) — Gzip response compression
- **`swagger-ui-express`** (`^5.0.1`) & **`swagger-jsdoc`** (`^6.3.0`) — Interactive OpenAPI docs (`/api-docs`)

### Testing, Load Testing, Linting & Process Management
- **`vitest`** (`^5.1.2`) & **`supertest`** (`^7.3.2`) — Automated unit & API integration testing
- **`autocannon`** (`^9.0.0`) — HTTP load & performance benchmarking
- **`eslint`** (`^10.17.0`), **`typescript-eslint`** (`^8.79.0`) & **`prettier`** (`^3.10.3`) — Linting & code formatting
- **PM2** (`ecosystem.config.cjs`) — Production clustering & auto-restart configuration

---

## 📘 Interactive Endpoints

- **Root Info**: `GET http://localhost:5000/`
- **Health Check**: `GET http://localhost:5000/health`
- **Swagger UI Docs**: `http://localhost:5000/api-docs`
- **Google OAuth (Better Auth)**: `http://localhost:5000/api/oauth/*`
- **Prometheus Metrics**: `GET http://localhost:5000/metrics`

---

## 🏗️ Project Structure (`src/`)

```text
e-commerce-backend-api/
├── src/
│   ├── config/env.ts              # Zod-validated environment configuration
│   ├── db/prisma.ts               # PostgreSQL Pool + @prisma/adapter-pg client
│   ├── lib/
│   │   ├── auth.ts                # Better Auth + Google OAuth config
│   │   ├── logger.ts              # Pino + Pino-HTTP logger
│   │   ├── metrics.ts             # Prometheus metrics registry
│   │   ├── r2.ts                  # Cloudflare R2 S3 upload helper
│   │   ├── redis.ts               # ioredis cache helper (graceful fallback)
│   │   ├── sentry.ts              # Sentry error monitoring
│   │   └── slug.ts                # slugify helper
│   ├── middleware/
│   │   ├── auth.middleware.ts     # JWT + Better Auth session + requireAdmin RBAC
│   │   ├── error.middleware.ts    # Global http-errors + Sentry handler
│   │   ├── upload.middleware.ts   # Multer + Sharp WebP + R2/local storage
│   │   └── validate.middleware.ts # Zod strict body validation
│   ├── queues/email.queue.ts      # BullMQ email queue & worker
│   ├── validators/schemas.ts      # Strict Zod schemas for all endpoints
│   ├── routes/                    # Modular TypeScript Express routers
│   ├── app.ts                     # Express app factory
│   └── server.ts                  # Server bootstrap & graceful shutdown
├── prisma/schema.prisma           # PostgreSQL + Better Auth schema
├── tests/api.test.ts              # Vitest + Supertest suite
├── scripts/load-test.mjs          # Autocannon load test runner
├── ecosystem.config.cjs           # PM2 cluster configuration
└── .env.example                   # Environment variable template
```

---

## 🚀 How to Run

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure `.env`**:
   Copy `.env.example` to `.env` and fill in `DATABASE_URL` (PostgreSQL), `JWT_SECRET`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `R2_*`, `REDIS_URL`, `RAZORPAY_*`, and `SENTRY_DSN`.

3. **Sync PostgreSQL Schema**:
   ```bash
   npx prisma db push
   ```

4. **Development / Build / Test / Production**:
   ```bash
   npm run dev        # Start TypeScript dev server (tsx watch)
   npm run build      # Compile TypeScript to dist/
   npm start          # Run compiled production build (node dist/server.js)
   npm run lint       # Run ESLint
   npm run format     # Format with Prettier
   npm test           # Run Vitest + Supertest suite
   npm run load-test  # Run Autocannon benchmark
   ```

5. **Run with PM2 (Production)**:
   ```bash
   npm run build
   pm2 start ecosystem.config.cjs --env production
   ```
