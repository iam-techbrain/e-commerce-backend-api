"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = void 0;
require("express-async-errors");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const express_rate_limit_1 = require("express-rate-limit");
const path_1 = __importDefault(require("path"));
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const node_1 = require("better-auth/node");
const env_1 = require("./config/env");
const auth_1 = require("./lib/auth");
const logger_1 = require("./lib/logger");
const metrics_1 = require("./lib/metrics");
const error_middleware_1 = require("./middleware/error.middleware");
const routes_1 = require("./routes");
const response_1 = require("./utils/response");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const swaggerSpec = require('../app/config/swagger.config');
const createApp = () => {
    const app = (0, express_1.default)();
    app.set('trust proxy', 1);
    // Security headers, CORS & gzip compression
    app.use((0, helmet_1.default)({ contentSecurityPolicy: false }));
    app.use((0, cors_1.default)({ origin: env_1.env.CORS_ORIGIN, credentials: true }));
    app.use((0, compression_1.default)());
    // Structured logging & Prometheus metrics
    app.use(logger_1.httpLogger);
    app.use(metrics_1.metricsMiddleware);
    // Better Auth (Google OAuth & Session endpoints) — mounted before express.json()
    app.all('/api/oauth/*', (0, node_1.toNodeHandler)(auth_1.auth));
    // Rate limiting
    const apiLimiter = (0, express_rate_limit_1.rateLimit)({
        windowMs: 15 * 60 * 1000,
        max: 300,
        standardHeaders: true,
        legacyHeaders: false
    });
    const authLimiter = (0, express_rate_limit_1.rateLimit)({
        windowMs: 15 * 60 * 1000,
        max: 30,
        standardHeaders: true,
        legacyHeaders: false
    });
    app.use('/api', apiLimiter);
    app.use('/api/auth', authLimiter);
    // Body parsers & static assets
    app.use(express_1.default.json({ limit: '2mb' }));
    app.use(express_1.default.urlencoded({ extended: true }));
    app.use(express_1.default.static(path_1.default.join(process.cwd(), 'public')));
    // Swagger & Prometheus Metrics
    app.use('/api-docs', swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(swaggerSpec));
    app.get('/metrics', async (_req, res) => {
        res.setHeader('Content-Type', metrics_1.register.contentType);
        res.send(await metrics_1.register.metrics());
    });
    app.get('/', (_req, res) => {
        res.json((0, response_1.formatResponse)(true, 'Welcome to Enterprise SaaS E-Commerce Production API', {
            documentation: '/api-docs',
            oauthBasePath: '/api/oauth',
            metrics: '/metrics',
            environment: env_1.env.NODE_ENV,
            version: '2.0.0'
        }));
    });
    app.get('/health', (_req, res) => {
        res.status(200).json((0, response_1.formatResponse)(true, 'Server is healthy', {
            status: 'ok',
            timestamp: new Date().toISOString()
        }));
    });
    if (env_1.env.NODE_ENV !== 'production') {
        app.get('/debug-sentry', (_req, _res) => {
            throw new Error('My first Sentry error!');
        });
    }
    (0, routes_1.registerRoutes)(app);
    // 404 Fallback
    app.use((req, res) => {
        res
            .status(404)
            .json((0, response_1.formatResponse)(false, 'Endpoint Not Found', null, `Endpoint Not Found: ${req.method} ${req.originalUrl}`));
    });
    app.use(error_middleware_1.errorHandler);
    return app;
};
exports.createApp = createApp;
//# sourceMappingURL=app.js.map