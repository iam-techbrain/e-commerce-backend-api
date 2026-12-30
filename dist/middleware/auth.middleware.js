"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAdmin = exports.verifyToken = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const node_1 = require("better-auth/node");
const env_1 = require("../config/env");
const auth_1 = require("../lib/auth");
const response_1 = require("../utils/response");
const verifyToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    // 1. Try JWT Bearer Token
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
            const decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
            req.user = decoded;
            return next();
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Invalid token';
            return res
                .status(403)
                .json((0, response_1.formatResponse)(false, 'Invalid or Expired Token! Please login again.', null, message));
        }
    }
    // 2. Try Better Auth Session Cookie (Google OAuth / Better Auth sessions)
    try {
        const session = await auth_1.auth.api.getSession({
            headers: (0, node_1.fromNodeHeaders)(req.headers)
        });
        if (session?.user) {
            const u = session.user;
            req.user = {
                id: Number(u.id),
                username: String(u.username || u.name || u.email || ''),
                email: String(u.email || ''),
                role: String(u.role || 'CUSTOMER')
            };
            return next();
        }
    }
    catch {
        // Fall through to 401
    }
    return res
        .status(401)
        .json((0, response_1.formatResponse)(false, 'Access Denied! No Authorization token or session provided.'));
};
exports.verifyToken = verifyToken;
const requireAdmin = (req, res, next) => {
    if (!req.user || req.user.role.toUpperCase() !== 'ADMIN') {
        return res
            .status(403)
            .json((0, response_1.formatResponse)(false, 'Access Denied! Admin privileges required.'));
    }
    return next();
};
exports.requireAdmin = requireAdmin;
//# sourceMappingURL=auth.middleware.js.map