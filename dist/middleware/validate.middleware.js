"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateBody = void 0;
const response_1 = require("../utils/response");
const validateBody = (schema) => {
    return (req, res, next) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            (0, response_1.deleteUploadedFile)(req.file);
            const errors = result.error.issues.map((issue) => {
                const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
                return `${path}${issue.message}`;
            });
            return res.status(400).json((0, response_1.formatResponse)(false, 'Schema validation failed!', null, errors));
        }
        req.body = result.data;
        return next();
    };
};
exports.validateBody = validateBody;
//# sourceMappingURL=validate.middleware.js.map