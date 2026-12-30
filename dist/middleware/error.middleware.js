"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = void 0;
const http_errors_1 = require("http-errors");
const env_1 = require("../config/env");
const logger_1 = require("../lib/logger");
const sentry_1 = require("../lib/sentry");
const response_1 = require("../utils/response");
const errorHandler = (err, req, res, _next) => {
    const statusCode = (0, http_errors_1.isHttpError)(err)
        ? err.statusCode
        : err.status || (res.statusCode !== 200 ? res.statusCode : 500);
    if (statusCode >= 500) {
        logger_1.logger.error({ err: err.stack || err.message, route: req.originalUrl }, 'Unhandled server error');
        (0, sentry_1.captureError)(err);
    }
    else {
        logger_1.logger.warn({ err: err.message, route: req.originalUrl, statusCode }, 'Client request error');
    }
    return res
        .status(statusCode)
        .json((0, response_1.formatResponse)(false, err.message || 'Internal Server Error', null, env_1.env.NODE_ENV === 'development' ? err.stack : undefined));
};
exports.errorHandler = errorHandler;
//# sourceMappingURL=error.middleware.js.map