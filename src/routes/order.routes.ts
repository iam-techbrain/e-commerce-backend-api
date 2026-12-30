import { Router } from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import PDFDocument from 'pdfkit';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { env } from '../config/env';
import { enqueueEmail } from '../queues/email.queue';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { orderSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

const getRazorpayClient = (): Razorpay => {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw createHttpError(500, 'Razorpay credentials are not configured on the server.');
  }
  return new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
};

router.post('/create', verifyToken, validateBody(orderSchemas.create), async (req, res) => {
  const userId = req.user!.id;
  const { addressId, couponCode } = req.body;

  const address = await prisma.address.findFirst({ where: { id: addressId, userId } });
  if (!address) throw createHttpError(404, 'Address not found or does not belong to you!');

  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: { items: { include: { product: true, variant: true } } }
  });
  if (!cart || cart.items.length === 0) throw createHttpError(400, 'Your cart is empty!');

  let subtotal = 0;
  for (const item of cart.items) {
    const availableStock = item.variant ? item.variant.stock : item.product.stock;
    if (item.quantity > availableStock) {
      throw createHttpError(400, `Product "${item.product.name}" is out of stock.`);
    }
    subtotal += item.quantity * (item.variant ? item.variant.price : item.product.price);
  }

  let discountAmount = 0;
  let appliedCouponId: number | null = null;
  if (couponCode) {
    const coupon = await prisma.coupon.findUnique({ where: { code: couponCode.toUpperCase() } });
    if (
      coupon &&
      coupon.isActive &&
      new Date() <= new Date(coupon.expiryDate) &&
      coupon.timesUsed < coupon.usageLimit &&
      subtotal >= coupon.minOrderValue
    ) {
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

  const dbOrder = await prisma.order.create({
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
    await prisma.coupon.update({ where: { id: appliedCouponId }, data: { timesUsed: { increment: 1 } } });
  }

  return res.status(201).json(
    formatResponse(true, 'Razorpay Order created successfully!', {
      order: dbOrder,
      razorpay: {
        orderId: razorpayOrder.id,
        keyId: env.RAZORPAY_KEY_ID,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency
      }
    })
  );
});

const verifyHandler = async (req: any, res: any) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const isTestDummy = env.NODE_ENV === 'development' && razorpay_payment_id.startsWith('pay_test_dummy');

  if (!isTestDummy) {
    if (!razorpay_signature) throw createHttpError(400, 'razorpay_signature is required.');
    const generated = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    if (generated !== razorpay_signature) throw createHttpError(400, 'Payment signature verification failed!');
  }

  const order = await prisma.order.findUnique({
    where: { razorpayOrderId: razorpay_order_id },
    include: { items: true, user: true, address: true }
  });
  if (!order) throw createHttpError(404, 'Order not found in database!');
  if (order.paymentStatus === 'PAID') {
    return res.status(200).json(formatResponse(true, 'Payment already verified for this order.', order));
  }
  if (order.orderStatus === 'CANCELLED') {
    throw createHttpError(400, 'Cannot verify payment for a cancelled order.');
  }

  const updated = await prisma.order.update({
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
      await prisma.productVariant
        .update({ where: { id: item.variantId }, data: { stock: { decrement: item.quantity } } })
        .catch(() => {});
    }
    await prisma.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } });
  }

  const cart = await prisma.cart.findUnique({ where: { userId: order.userId } });
  if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });

  await enqueueEmail({
    type: 'ORDER_CONFIRMATION',
    toEmail: updated.user.email,
    orderNumber: updated.orderNumber,
    finalAmount: updated.finalAmount,
    paymentStatus: updated.paymentStatus
  });

  return res.status(200).json(formatResponse(true, 'Payment Verified! Order placed successfully.', updated));
};

router.post('/verify', verifyToken, validateBody(orderSchemas.verify), verifyHandler);
router.post('/verify-payment', verifyToken, validateBody(orderSchemas.verify), verifyHandler);

router.get('/my-orders', verifyToken, async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { userId: req.user!.id },
    include: { items: { include: { product: true, variant: true } }, address: true },
    orderBy: { createdAt: 'desc' }
  });
  return res.status(200).json(formatResponse(true, 'User orders history fetched', orders));
});

router.get('/admin/all', verifyToken, requireAdmin, async (_req, res) => {
  const orders = await prisma.order.findMany({
    include: {
      user: { select: { username: true, email: true } },
      items: { include: { product: true, variant: true } },
      address: true
    },
    orderBy: { createdAt: 'desc' }
  });
  return res.status(200).json(formatResponse(true, 'All admin orders fetched', orders));
});

router.get('/:orderId/invoice', verifyToken, async (req, res) => {
  const orderId = Number(req.params.orderId);
  const isAdmin = req.user!.role.toUpperCase() === 'ADMIN';
  const order = await prisma.order.findFirst({
    where: isAdmin ? { id: orderId } : { id: orderId, userId: req.user!.id },
    include: { user: true, address: true, items: { include: { product: true } } }
  });
  if (!order) throw createHttpError(404, 'Order invoice not found!');

  const doc = new PDFDocument({ margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=Invoice-${order.orderNumber}.pdf`);
  doc.pipe(res);
  doc.fontSize(20).fillColor('#4F46E5').text('SaaS E-Commerce Store');
  doc.fontSize(10).fillColor('#666').text(`Support: ${env.SUPPORT_EMAIL}`).moveDown();
  doc.fontSize(14).fillColor('#000').text(`INVOICE #${order.orderNumber}`);
  doc.fontSize(10).text(`Billed To: ${order.address.fullName} (${order.address.city})`).moveDown();
  order.items.forEach((item, i) => {
    doc.text(`${i + 1}. ${item.product.name} x ${item.quantity} — ₹${item.totalPrice}`);
  });
  doc.moveDown().fontSize(12).text(`Total Paid: ₹${order.finalAmount}`);
  doc.end();
});

router.get('/:id', verifyToken, async (req, res) => {
  const order = await prisma.order.findFirst({
    where: { id: Number(req.params.id), userId: req.user!.id },
    include: { items: { include: { product: true, variant: true } }, address: true }
  });
  if (!order) throw createHttpError(404, 'Order not found!');
  return res.status(200).json(formatResponse(true, 'Order details fetched', order));
});

router.put('/:id/status', verifyToken, requireAdmin, validateBody(orderSchemas.updateStatus), async (req, res) => {
  const updated = await prisma.order.update({
    where: { id: Number(req.params.id) },
    data: { orderStatus: req.body.orderStatus },
    include: { items: { include: { product: true, variant: true } }, address: true, user: true }
  });

  await enqueueEmail({
    type: 'ORDER_STATUS_UPDATE',
    toEmail: updated.user.email,
    orderNumber: updated.orderNumber,
    orderStatus: req.body.orderStatus
  });

  return res
    .status(200)
    .json(formatResponse(true, `Order status updated to "${req.body.orderStatus}" successfully!`, updated));
});

router.post('/:id/cancel', verifyToken, async (req, res) => {
  const id = Number(req.params.id);
  const order = await prisma.order.findFirst({
    where: { id, userId: req.user!.id },
    include: { items: true }
  });
  if (!order) throw createHttpError(404, 'Order not found!');
  if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(order.orderStatus)) {
    throw createHttpError(400, `Order cannot be cancelled because its status is "${order.orderStatus}".`);
  }

  if (order.paymentStatus === 'PAID') {
    for (const item of order.items) {
      if (item.variantId) {
        await prisma.productVariant
          .update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } })
          .catch(() => {});
      }
      await prisma.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
    }
  }

  const cancelled = await prisma.order.update({ where: { id }, data: { orderStatus: 'CANCELLED' } });
  return res.status(200).json(formatResponse(true, 'Order cancelled successfully!', cancelled));
});

export default router;
