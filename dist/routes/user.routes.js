"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const http_errors_1 = __importDefault(require("http-errors"));
const prisma_1 = require("../db/prisma");
const auth_middleware_1 = require("../middleware/auth.middleware");
const upload_middleware_1 = require("../middleware/upload.middleware");
const validate_middleware_1 = require("../middleware/validate.middleware");
const schemas_1 = require("../validators/schemas");
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
router.get('/', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (_req, res) => {
    const users = await prisma_1.prisma.user.findMany({
        select: {
            id: true,
            username: true,
            email: true,
            phone: true,
            role: true,
            gender: true,
            avatar: true,
            createdAt: true
        },
        orderBy: { createdAt: 'desc' }
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Users fetched successfully', users));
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
    if (!user)
        throw (0, http_errors_1.default)(404, 'User profile not found.');
    return res.status(200).json((0, response_1.formatResponse)(true, 'User Profile fetched', user));
});
router.put('/:id', auth_middleware_1.verifyToken, upload_middleware_1.upload.single('avatar'), (0, validate_middleware_1.validateBody)(schemas_1.userSchemas.update), async (req, res) => {
    const id = Number(req.params.id);
    const isAdmin = req.user.role.toUpperCase() === 'ADMIN';
    if (!isAdmin && req.user.id !== id) {
        throw (0, http_errors_1.default)(403, 'Access Denied! You can only update your own profile.');
    }
    const user = await prisma_1.prisma.user.findUnique({ where: { id } });
    if (!user)
        throw (0, http_errors_1.default)(404, 'User not found!');
    const { username, email, phone, role, gender, avatar, password, currentPassword } = req.body;
    const updateData = {};
    if (username !== undefined)
        updateData.username = username;
    if (email !== undefined)
        updateData.email = email;
    if (phone !== undefined)
        updateData.phone = phone;
    if (role !== undefined && isAdmin)
        updateData.role = String(role).toUpperCase();
    if (gender !== undefined) {
        updateData.gender = gender;
        if (avatar === undefined &&
            (!user.avatar || user.avatar.includes('/avatars/') || user.avatar.includes('/uploads/users/'))) {
            updateData.avatar =
                String(gender).toLowerCase() === 'female'
                    ? '/uploads/users/female-avatar.avif'
                    : '/uploads/users/male-avatar.avif';
        }
    }
    const file = req.file;
    if (file) {
        updateData.avatar = file.relativeUrl || `/uploads/${file.filename}`;
    }
    else if (avatar !== undefined) {
        updateData.avatar = avatar;
    }
    if (password) {
        if (!isAdmin) {
            if (!currentPassword) {
                throw (0, http_errors_1.default)(400, 'Current password is required to set a new password!');
            }
            if (!user.password || !(await bcryptjs_1.default.compare(currentPassword, user.password))) {
                throw (0, http_errors_1.default)(400, 'Current password is incorrect!');
            }
        }
        updateData.password = await bcryptjs_1.default.hash(password, 10);
    }
    const updated = await prisma_1.prisma.user.update({
        where: { id },
        data: updateData,
        select: {
            id: true,
            username: true,
            email: true,
            phone: true,
            role: true,
            gender: true,
            avatar: true,
            updatedAt: true
        }
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'User details updated successfully!', updated));
});
router.delete('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const user = await prisma_1.prisma.user.findUnique({ where: { id } });
    if (!user)
        throw (0, http_errors_1.default)(404, 'User not found!');
    await prisma_1.prisma.user.delete({ where: { id } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'User deleted successfully!'));
});
exports.default = router;
//# sourceMappingURL=user.routes.js.map