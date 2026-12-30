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
router.get('/', async (_req, res) => {
    const coupons = await prisma_1.prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Coupons fetched successfully', coupons));
});
router.post('/', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, (0, validate_middleware_1.validateBody)(schemas_1.couponSchemas.create), async (req, res) => {
    const code = req.body.code.toUpperCase();
    const existing = await prisma_1.prisma.coupon.findUnique({ where: { code } });
    if (existing)
        throw (0, http_errors_1.default)(400, 'A coupon with this code already exists!');
    const coupon = await prisma_1.prisma.coupon.create({
        data: {
            code,
            discountType: req.body.discountType,
            discountValue: req.body.discountValue,
            minOrderValue: req.body.minOrderValue ?? 0,
            maxDiscountAmount: req.body.maxDiscountAmount ?? null,
            usageLimit: req.body.usageLimit ?? 100,
            expiryDate: new Date(req.body.expiryDate),
            isActive: req.body.isActive ?? true
        }
    });
    return res.status(201).json((0, response_1.formatResponse)(true, 'Coupon created successfully!', coupon));
});
router.post('/apply', (0, validate_middleware_1.validateBody)(schemas_1.couponSchemas.apply), async (req, res) => {
    const code = req.body.code.toUpperCase();
    const coupon = await prisma_1.prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive)
        throw (0, http_errors_1.default)(404, 'Invalid or inactive coupon code!');
    if (new Date() > new Date(coupon.expiryDate))
        throw (0, http_errors_1.default)(400, 'This coupon code has expired!');
    if (coupon.timesUsed >= coupon.usageLimit)
        throw (0, http_errors_1.default)(400, 'Coupon usage limit reached!');
    if (req.body.cartAmount < coupon.minOrderValue) {
        throw (0, http_errors_1.default)(400, `Minimum order amount of ₹${coupon.minOrderValue} required.`);
    }
    let discountAmount = coupon.discountType === 'PERCENTAGE'
        ? (req.body.cartAmount * coupon.discountValue) / 100
        : coupon.discountValue;
    if (coupon.discountType === 'PERCENTAGE' && coupon.maxDiscountAmount) {
        discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
    }
    discountAmount = Math.min(discountAmount, req.body.cartAmount);
    return res.status(200).json((0, response_1.formatResponse)(true, 'Coupon applied successfully!', {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount,
        originalAmount: req.body.cartAmount,
        finalAmount: req.body.cartAmount - discountAmount
    }));
});
router.delete('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    await prisma_1.prisma.coupon.delete({ where: { id } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Coupon deleted successfully!'));
});
exports.default = router;
//# sourceMappingURL=coupon.routes.js.map