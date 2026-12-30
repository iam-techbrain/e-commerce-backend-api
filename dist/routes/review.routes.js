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
router.get('/product/:productId', async (req, res) => {
    const productId = Number(req.params.productId);
    const reviews = await prisma_1.prisma.review.findMany({
        where: { productId },
        include: { user: { select: { username: true } } },
        orderBy: { createdAt: 'desc' }
    });
    const avgRating = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;
    return res.status(200).json((0, response_1.formatResponse)(true, 'Product reviews fetched', {
        totalReviews: reviews.length,
        averageRating: Math.round(avgRating * 10) / 10,
        reviews
    }));
});
router.post('/', auth_middleware_1.verifyToken, (0, validate_middleware_1.validateBody)(schemas_1.reviewSchemas.add), async (req, res) => {
    const userId = req.user.id;
    const { productId, rating, comment } = req.body;
    const product = await prisma_1.prisma.product.findUnique({ where: { id: productId } });
    if (!product)
        throw (0, http_errors_1.default)(404, 'Product not found!');
    const existing = await prisma_1.prisma.review.findFirst({ where: { userId, productId } });
    if (existing) {
        const updated = await prisma_1.prisma.review.update({
            where: { id: existing.id },
            data: { rating, comment }
        });
        return res.status(200).json((0, response_1.formatResponse)(true, 'Review updated successfully!', updated));
    }
    const review = await prisma_1.prisma.review.create({
        data: { userId, productId, rating, comment },
        include: { user: { select: { username: true } } }
    });
    return res.status(201).json((0, response_1.formatResponse)(true, 'Review added successfully!', review));
});
router.delete('/:id', auth_middleware_1.verifyToken, async (req, res) => {
    const id = Number(req.params.id);
    const review = await prisma_1.prisma.review.findFirst({ where: { id, userId: req.user.id } });
    if (!review)
        throw (0, http_errors_1.default)(404, 'Review not found or does not belong to you!');
    await prisma_1.prisma.review.delete({ where: { id } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Review deleted successfully!'));
});
exports.default = router;
//# sourceMappingURL=review.routes.js.map