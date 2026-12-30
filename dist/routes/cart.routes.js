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
const getOrCreateCart = async (userId) => {
    let cart = await prisma_1.prisma.cart.findUnique({
        where: { userId },
        include: {
            items: {
                include: {
                    product: { include: { category: true } },
                    variant: true
                }
            }
        }
    });
    if (!cart) {
        cart = await prisma_1.prisma.cart.create({
            data: { userId },
            include: {
                items: {
                    include: {
                        product: { include: { category: true } },
                        variant: true
                    }
                }
            }
        });
    }
    return cart;
};
router.get('/', auth_middleware_1.verifyToken, async (req, res) => {
    const cart = await getOrCreateCart(req.user.id);
    let subtotal = 0;
    let totalItems = 0;
    const items = cart.items.map((item) => {
        const effectivePrice = item.variant ? item.variant.price : item.product.price;
        const effectiveStock = item.variant ? item.variant.stock : item.product.stock;
        const itemTotal = item.quantity * effectivePrice;
        subtotal += itemTotal;
        totalItems += item.quantity;
        return {
            id: item.id,
            productId: item.productId,
            variantId: item.variantId ?? null,
            variantTitle: item.variant?.title ?? null,
            productName: item.product.name,
            productImage: item.variant?.imageUrl || item.product.imageUrl,
            price: effectivePrice,
            mrp: item.variant?.mrp || item.product.mrp || null,
            quantity: item.quantity,
            stockAvailable: effectiveStock,
            itemTotal
        };
    });
    return res
        .status(200)
        .json((0, response_1.formatResponse)(true, 'User cart fetched successfully', { cartId: cart.id, totalItems, subtotal, items }));
});
router.post('/', auth_middleware_1.verifyToken, (0, validate_middleware_1.validateBody)(schemas_1.cartSchemas.addItem), async (req, res) => {
    const userId = req.user.id;
    const { productId, variantId = null, quantity = 1 } = req.body;
    const product = await prisma_1.prisma.product.findUnique({ where: { id: productId } });
    if (!product)
        throw (0, http_errors_1.default)(404, 'Product not found!');
    let variant = null;
    if (variantId) {
        variant = await prisma_1.prisma.productVariant.findFirst({ where: { id: variantId, productId } });
        if (!variant)
            throw (0, http_errors_1.default)(404, 'Product variant not found!');
    }
    const availableStock = variant ? variant.stock : product.stock;
    const cart = await getOrCreateCart(userId);
    const existingItem = await prisma_1.prisma.cartItem.findFirst({
        where: { cartId: cart.id, productId, variantId }
    });
    const newQty = existingItem ? existingItem.quantity + quantity : quantity;
    if (newQty > availableStock) {
        throw (0, http_errors_1.default)(400, `Stock limit exceeded! Only ${availableStock} units available.`);
    }
    if (existingItem) {
        await prisma_1.prisma.cartItem.update({ where: { id: existingItem.id }, data: { quantity: newQty } });
    }
    else {
        await prisma_1.prisma.cartItem.create({ data: { cartId: cart.id, productId, variantId, quantity } });
    }
    return res.status(200).json((0, response_1.formatResponse)(true, 'Product added to cart!'));
});
router.put('/:itemId', auth_middleware_1.verifyToken, (0, validate_middleware_1.validateBody)(schemas_1.cartSchemas.updateQuantity), async (req, res) => {
    const itemId = Number(req.params.itemId);
    const cart = await getOrCreateCart(req.user.id);
    const cartItem = await prisma_1.prisma.cartItem.findFirst({
        where: { id: itemId, cartId: cart.id },
        include: { product: true, variant: true }
    });
    if (!cartItem)
        throw (0, http_errors_1.default)(404, 'Cart item not found!');
    const availableStock = cartItem.variant ? cartItem.variant.stock : cartItem.product.stock;
    if (req.body.quantity > availableStock) {
        throw (0, http_errors_1.default)(400, `Stock limit exceeded! Maximum ${availableStock} units available.`);
    }
    await prisma_1.prisma.cartItem.update({ where: { id: itemId }, data: { quantity: req.body.quantity } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Cart item quantity updated!'));
});
router.delete('/clear', auth_middleware_1.verifyToken, async (req, res) => {
    const cart = await getOrCreateCart(req.user.id);
    await prisma_1.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Cart cleared successfully!'));
});
router.delete('/:itemId', auth_middleware_1.verifyToken, async (req, res) => {
    const itemId = Number(req.params.itemId);
    const cart = await getOrCreateCart(req.user.id);
    const cartItem = await prisma_1.prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
    if (!cartItem)
        throw (0, http_errors_1.default)(404, 'Cart item not found!');
    await prisma_1.prisma.cartItem.delete({ where: { id: itemId } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Item removed from cart!'));
});
exports.default = router;
//# sourceMappingURL=cart.routes.js.map