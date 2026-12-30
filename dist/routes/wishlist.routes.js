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
    const wishlist = await prisma_1.prisma.wishlist.findMany({
        where: { userId: req.user.id },
        include: { product: { include: { category: true } } },
        orderBy: { createdAt: 'desc' }
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'User wishlist fetched successfully', wishlist));
});
router.post('/toggle', auth_middleware_1.verifyToken, (0, validate_middleware_1.validateBody)(schemas_1.wishlistSchemas.toggle), async (req, res) => {
    const userId = req.user.id;
    const { productId } = req.body;
    const product = await prisma_1.prisma.product.findUnique({ where: { id: productId } });
    if (!product)
        throw (0, http_errors_1.default)(404, 'Product not found!');
    const existing = await prisma_1.prisma.wishlist.findUnique({
        where: { userId_productId: { userId, productId } }
    });
    if (existing) {
        await prisma_1.prisma.wishlist.delete({ where: { id: existing.id } });
        return res.status(200).json((0, response_1.formatResponse)(true, 'Product removed from wishlist!', { isWishlisted: false }));
    }
    const created = await prisma_1.prisma.wishlist.create({
        data: { userId, productId },
        include: { product: true }
    });
    return res
        .status(201)
        .json((0, response_1.formatResponse)(true, 'Product added to wishlist!', { isWishlisted: true, wishlist: created }));
});
exports.default = router;
//# sourceMappingURL=wishlist.routes.js.map