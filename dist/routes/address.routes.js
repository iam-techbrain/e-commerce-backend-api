"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const http_errors_1 = __importDefault(require("http-errors"));
const prisma_1 = require("../db/prisma");
const auth_middleware_1 = require("../middleware/auth.middleware");
const validate_middleware_1 = require("../middleware/validate.middleware");
const schemas_1 = require("../validators/schemas");
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
router.get('/', auth_middleware_1.verifyToken, async (req, res) => {
    const addresses = await prisma_1.prisma.address.findMany({
        where: { userId: req.user.id },
        orderBy: { isDefault: 'desc' }
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'User addresses fetched successfully', addresses));
});
router.post('/', auth_middleware_1.verifyToken, (0, validate_middleware_1.validateBody)(schemas_1.addressSchemas.create), async (req, res) => {
    const userId = req.user.id;
    if (req.body.isDefault) {
        await prisma_1.prisma.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    const address = await prisma_1.prisma.address.create({
        data: {
            userId,
            fullName: req.body.fullName,
            phone: req.body.phone,
            addressLine1: req.body.addressLine1,
            addressLine2: req.body.addressLine2 ?? null,
            city: req.body.city,
            state: req.body.state,
            pincode: req.body.pincode,
            country: req.body.country || 'India',
            isDefault: Boolean(req.body.isDefault)
        }
    });
    return res.status(201).json((0, response_1.formatResponse)(true, 'Address added successfully!', address));
});
router.put('/:id', auth_middleware_1.verifyToken, (0, validate_middleware_1.validateBody)(schemas_1.addressSchemas.update), async (req, res) => {
    const userId = req.user.id;
    const id = Number(req.params.id);
    const existing = await prisma_1.prisma.address.findFirst({ where: { id, userId } });
    if (!existing)
        throw (0, http_errors_1.default)(404, 'Address not found!');
    if (req.body.isDefault) {
        await prisma_1.prisma.address.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    const updated = await prisma_1.prisma.address.update({
        where: { id },
        data: req.body
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Address updated successfully!', updated));
});
router.delete('/:id', auth_middleware_1.verifyToken, async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma_1.prisma.address.findFirst({ where: { id, userId: req.user.id } });
    if (!existing)
        throw (0, http_errors_1.default)(404, 'Address not found!');
    await prisma_1.prisma.address.delete({ where: { id } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Address deleted successfully!'));
});
exports.default = router;
//# sourceMappingURL=address.routes.js.map