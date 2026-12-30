"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const http_errors_1 = __importDefault(require("http-errors"));
const prisma_1 = require("../db/prisma");
const env_1 = require("../config/env");
const auth_middleware_1 = require("../middleware/auth.middleware");
const validate_middleware_1 = require("../middleware/validate.middleware");
const schemas_1 = require("../validators/schemas");
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
router.post('/register', (0, validate_middleware_1.validateBody)(schemas_1.authSchemas.register), async (req, res) => {
    const { username, email, password, phone, gender } = req.body;
    const existing = await prisma_1.prisma.user.findFirst({
        where: { OR: [{ email }, { username }] }
    });
    if (existing) {
        throw (0, http_errors_1.default)(400, 'Email or username is already registered!');
    }
    const hashedPassword = await bcryptjs_1.default.hash(password, 10);
    const selectedGender = gender.toLowerCase() === 'female' ? 'female' : 'male';
    const assignedAvatar = selectedGender === 'female'
        ? '/uploads/users/female-avatar.avif'
        : '/uploads/users/male-avatar.avif';
    const newUser = await prisma_1.prisma.user.create({
        data: {
            username,
            name: username,
            email,
            phone,
            password: hashedPassword,
            role: 'CUSTOMER',
            gender: selectedGender,
            avatar: assignedAvatar
        },
        select: {
            id: true,
            username: true,
            email: true,
            phone: true,
            role: true,
            gender: true,
            avatar: true,
            createdAt: true
        }
    });
    return res.status(201).json((0, response_1.formatResponse)(true, 'User registered successfully!', newUser));
});
router.post('/login', (0, validate_middleware_1.validateBody)(schemas_1.authSchemas.login), async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma_1.prisma.user.findUnique({ where: { email } });
    if (!user || !user.password) {
        throw (0, http_errors_1.default)(401, 'Invalid email or password.');
    }
    const isMatch = await bcryptjs_1.default.compare(password, user.password);
    if (!isMatch) {
        throw (0, http_errors_1.default)(401, 'Invalid email or password.');
    }
    const token = jsonwebtoken_1.default.sign({ id: user.id, username: user.username, email: user.email, role: user.role }, env_1.env.JWT_SECRET, { expiresIn: env_1.env.JWT_EXPIRES_IN });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Login successful!', {
        token,
        user: {
            id: user.id,
            username: user.username,
            email: user.email,
            phone: user.phone || null,
            role: user.role,
            gender: user.gender || 'male',
            avatar: user.avatar ||
                (user.gender?.toLowerCase() === 'female'
                    ? '/uploads/users/female-avatar.avif'
                    : '/uploads/users/male-avatar.avif')
        }
    }));
});
router.get('/profile', auth_middleware_1.verifyToken, async (req, res) => {
    const user = await prisma_1.prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
            id: true,
            username: true,
            email: true,
            phone: true,
            role: true,
            gender: true,
            avatar: true,
            createdAt: true
        }
    });
    if (!user) {
        throw (0, http_errors_1.default)(404, 'User profile not found.');
    }
    return res.status(200).json((0, response_1.formatResponse)(true, 'User Profile fetched', user));
});
exports.default = router;
//# sourceMappingURL=auth.routes.js.map