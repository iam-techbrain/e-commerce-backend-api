"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.httpLogger = exports.logger = void 0;
const pino_1 = __importDefault(require("pino"));
const pino_http_1 = __importDefault(require("pino-http"));
const env_1 = require("../config/env");
exports.logger = (0, pino_1.default)({
    level: env_1.env.LOG_LEVEL,
    ...(env_1.env.NODE_ENV === 'development'
        ? {
            formatters: {
                level: (label) => ({ level: label })
            }
        }
        : {})
});
exports.httpLogger = (0, pino_http_1.default)({
    logger: exports.logger,
    autoLogging: env_1.env.NODE_ENV !== 'test',
    serializers: {
        req: (req) => ({ method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode })
    }
});
//# sourceMappingURL=logger.js.map