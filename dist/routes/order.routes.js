"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const crypto_1 = __importDefault(require("crypto"));
const razorpay_1 = __importDefault(require("razorpay"));
const pdfkit_1 = __importDefault(require("pdfkit"));
const http_errors_1 = __importDefault(require("http-errors"));
const prisma_1 = require("../db/prisma");
const env_1 = require("../config/env");
const email_queue_1 = require("../queues/email.queue");
const auth_middleware_1 = require("../middleware/auth.middleware");
const validate_middleware_1 = require("../middleware/validate.middleware");
const schemas_1 = require("../validators/schemas");
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
const getRazorpayClient = () => {
    if (!env_1.env.RAZORPAY_KEY_ID || !env_1.env.RAZORPAY_KEY_SECRET) {
        throw (0, http_errors_1.default)(500, 'Razorpay credentials are not configured on the server.');
    }
    return new razorpay_1.default({ key_id: env_1.env.RAZORPAY_KEY_ID, key_secret: env_1.env.RAZORPAY_KEY_SECRET });
};
router.post('/create', auth_middleware_1.verifyToken, (0, validate_middleware_1.validateBody)(schemas_1.orderSchemas.create), async (req, res) => {
    const userId = req.user.id;
    const { addressId, couponCode } = req.body;
    const address = await prisma_1.prisma.address.findFirst({ where: { id: addressId, userId } });
    if (!address)
        throw (0, http_errors_1.default)(404, 'Address not found or does not belong to you!');
    const cart = await prisma_1.prisma.cart.findUnique({
        where: { userId },
        include: { items: { include: { product: true, variant: true } } }
    });
    if (!cart || cart.items.length === 0)
        throw (0, http_errors_1.default)(400, 'Your cart is empty!');
    let subtotal = 0;
    for (const item of cart.items) {
        const availableStock = item.variant ? item.variant.stock : item.product.stock;
        if (item.quantity > availableStock) {
            throw (0, http_errors_1.default)(400, `Product "${item.product.name}" is out of stock.`);
        }
        subtotal += item.quantity * (item.variant ? item.variant.price : item.product.price);
    }
    let discountAmount = 0;
    let appliedCouponId = null;
    if (couponCode) {
        const coupon = await prisma_1.prisma.coupon.findUnique({ where: { code: couponCode.toUpperCase() } });
        if (coupon &&
            coupon.isActive &&
            new Date() <= new Date(coupon.expiryDate) &&
            coupon.timesUsed < coupon.usageLimit &&
            subtotal >= coupon.minOrderValue) {
            discountAmount =
                coupon.discountType === 'PERCENTAGE'
                    ? (subtotal * coupon.discountValue) / 100
                    : coupon.discountValue;
            if (coupon.discountType === 'PERCENTAGE' && coupon.maxDiscountAmount) {
                discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
            }
            discountAmount = Math.min(discountAmount, subtotal);
            appliedCouponId = coupon.id;
        }
    }
    const shippingFee = subtotal > 1000 ? 0 : 50;
    const taxAmount = (subtotal - discountAmount) * 0.18;
    const finalAmount = Math.round((subtotal - discountAmount + shippingFee + taxAmount) * 100) / 100;
    const razorpay = getRazorpayClient();
    const razorpayOrder = await razorpay.orders.create({
        amount: Math.round(finalAmount * 100),
        currency: 'INR',
        receipt: `receipt_order_${Date.now()}`
    });
    const dbOrder = await prisma_1.prisma.order.create({
        data: {
            orderNumber: `ORD-${Date.now()}`,
            userId,
            addressId,
            totalAmount: subtotal,
            discountAmount,
            shippingFee,
            taxAmount,
            finalAmount,
            paymentStatus: 'PENDING',
            orderStatus: 'PENDING',
            razorpayOrderId: razorpayOrder.id,
            items: {
                create: cart.items.map((item) => {
                    const unitPrice = item.variant ? item.variant.price : item.product.price;
                    return {
                        productId: item.productId,
                        variantId: item.variantId ?? null,
                        variantName: item.variant ? item.variant.title || 'Standard' : null,
                        quantity: item.quantity,
                        unitPrice,
                        totalPrice: item.quantity * unitPrice
                    };
                })
            }
        },
        include: { items: { include: { product: true, variant: true } }, address: true, user: true }
    });
    if (appliedCouponId) {
        await prisma_1.prisma.coupon.update({ where: { id: appliedCouponId }, data: { timesUsed: { increment: 1 } } });
    }
    return res.status(201).json((0, response_1.formatResponse)(true, 'Razorpay Order created successfully!', {
        order: dbOrder,
        razorpay: {
            orderId: razorpayOrder.id,
            keyId: env_1.env.RAZORPAY_KEY_ID,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency
        }
    }));
});
const verifyHandler = async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const isTestDummy = env_1.env.NODE_ENV === 'development' && razorpay_payment_id.startsWith('pay_test_dummy');
    if (!isTestDummy) {
        if (!razorpay_signature)
            throw (0, http_errors_1.default)(400, 'razorpay_signature is required.');
        const generated = crypto_1.default
            .createHmac('sha256', env_1.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');
        if (generated !== razorpay_signature)
            throw (0, http_errors_1.default)(400, 'Payment signature verification failed!');
    }
    const order = await prisma_1.prisma.order.findUnique({
        where: { razorpayOrderId: razorpay_order_id },
        include: { items: true, user: true, address: true }
    });
    if (!order)
        throw (0, http_errors_1.default)(404, 'Order not found in database!');
    if (order.paymentStatus === 'PAID') {
        return res.status(200).json((0, response_1.formatResponse)(true, 'Payment already verified for this order.', order));
    }
    if (order.orderStatus === 'CANCELLED') {
        throw (0, http_errors_1.default)(400, 'Cannot verify payment for a cancelled order.');
    }
    const updated = await prisma_1.prisma.order.update({
        where: { id: order.id },
        data: {
            paymentStatus: 'PAID',
            orderStatus: 'PROCESSING',
            razorpayPaymentId: razorpay_payment_id,
            razorpaySignature: razorpay_signature || 'TEST_DUMMY_SIGNATURE'
        },
        include: { items: { include: { product: true } }, address: true, user: true }
    });
    for (const item of order.items) {
        if (item.variantId) {
            await prisma_1.prisma.productVariant
                .update({ where: { id: item.variantId }, data: { stock: { decrement: item.quantity } } })
                .catch(() => { });
        }
        await prisma_1.prisma.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } });
    }
    const cart = await prisma_1.prisma.cart.findUnique({ where: { userId: order.userId } });
    if (cart)
        await prisma_1.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await (0, email_queue_1.enqueueEmail)({
        type: 'ORDER_CONFIRMATION',
        toEmail: updated.user.email,
        orderNumber: updated.orderNumber,
        finalAmount: updated.finalAmount,
        paymentStatus: updated.paymentStatus
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Payment Verified! Order placed successfully.', updated));
};
router.post('/verify', auth_middleware_1.verifyToken, (0, validate_middleware_1.validateBody)(schemas_1.orderSchemas.verify), verifyHandler);
router.post('/verify-payment', auth_middleware_1.verifyToken, (0, validate_middleware_1.validateBody)(schemas_1.orderSchemas.verify), verifyHandler);
router.get('/my-orders', auth_middleware_1.verifyToken, async (req, res) => {
    const orders = await prisma_1.prisma.order.findMany({
        where: { userId: req.user.id },
        include: { items: { include: { product: true, variant: true } }, address: true },
        orderBy: { createdAt: 'desc' }
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'User orders history fetched', orders));
});
router.get('/admin/all', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (_req, res) => {
    const orders = await prisma_1.prisma.order.findMany({
        include: {
            user: { select: { username: true, email: true } },
            items: { include: { product: true, variant: true } },
            address: true
        },
        orderBy: { createdAt: 'desc' }
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'All admin orders fetched', orders));
});
router.get('/:orderId/invoice', auth_middleware_1.verifyToken, async (req, res) => {
    const orderId = Number(req.params.orderId);
    const isAdmin = req.user.role.toUpperCase() === 'ADMIN';
    const order = await prisma_1.prisma.order.findFirst({
        where: isAdmin ? { id: orderId } : { id: orderId, userId: req.user.id },
        include: { user: true, address: true, items: { include: { product: true } } }
    });
    if (!order)
        throw (0, http_errors_1.default)(404, 'Order invoice not found!');
    const doc = new pdfkit_1.default({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Invoice-${order.orderNumber}.pdf`);
    doc.pipe(res);
    doc.fontSize(20).fillColor('#4F46E5').text('SaaS E-Commerce Store');
    doc.fontSize(10).fillColor('#666').text(`Support: ${env_1.env.SUPPORT_EMAIL}`).moveDown();
    doc.fontSize(14).fillColor('#000').text(`INVOICE #${order.orderNumber}`);
    doc.fontSize(10).text(`Billed To: ${order.address.fullName} (${order.address.city})`).moveDown();
    order.items.forEach((item, i) => {
        doc.text(`${i + 1}. ${item.product.name} x ${item.quantity} — ₹${item.totalPrice}`);
    });
    doc.moveDown().fontSize(12).text(`Total Paid: ₹${order.finalAmount}`);
    doc.end();
});
router.get('/:id', auth_middleware_1.verifyToken, async (req, res) => {
    const order = await prisma_1.prisma.order.findFirst({
        where: { id: Number(req.params.id), userId: req.user.id },
        include: { items: { include: { product: true, variant: true } }, address: true }
    });
    if (!order)
        throw (0, http_errors_1.default)(404, 'Order not found!');
    return res.status(200).json((0, response_1.formatResponse)(true, 'Order details fetched', order));
});
router.put('/:id/status', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, (0, validate_middleware_1.validateBody)(schemas_1.orderSchemas.updateStatus), async (req, res) => {
    const updated = await prisma_1.prisma.order.update({
        where: { id: Number(req.params.id) },
        data: { orderStatus: req.body.orderStatus },
        include: { items: { include: { product: true, variant: true } }, address: true, user: true }
    });
    await (0, email_queue_1.enqueueEmail)({
        type: 'ORDER_STATUS_UPDATE',
        toEmail: updated.user.email,
        orderNumber: updated.orderNumber,
        orderStatus: req.body.orderStatus
    });
    return res
        .status(200)
        .json((0, response_1.formatResponse)(true, `Order status updated to "${req.body.orderStatus}" successfully!`, updated));
});
router.post('/:id/cancel', auth_middleware_1.verifyToken, async (req, res) => {
    const id = Number(req.params.id);
    const order = await prisma_1.prisma.order.findFirst({
        where: { id, userId: req.user.id },
        include: { items: true }
    });
    if (!order)
        throw (0, http_errors_1.default)(404, 'Order not found!');
    if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(order.orderStatus)) {
        throw (0, http_errors_1.default)(400, `Order cannot be cancelled because its status is "${order.orderStatus}".`);
    }
    if (order.paymentStatus === 'PAID') {
        for (const item of order.items) {
            if (item.variantId) {
                await prisma_1.prisma.productVariant
                    .update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } })
                    .catch(() => { });
            }
            await prisma_1.prisma.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
        }
    }
    const cancelled = await prisma_1.prisma.order.update({ where: { id }, data: { orderStatus: 'CANCELLED' } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Order cancelled successfully!', cancelled));
});
exports.default = router;
//# sourceMappingURL=order.routes.js.map