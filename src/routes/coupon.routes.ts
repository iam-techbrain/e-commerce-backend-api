import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { couponSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/', async (_req, res) => {
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  return res.status(200).json(formatResponse(true, 'Coupons fetched successfully', coupons));
});

router.post('/', verifyToken, requireAdmin, validateBody(couponSchemas.create), async (req, res) => {
  const code = req.body.code.toUpperCase();
  const existing = await prisma.coupon.findUnique({ where: { code } });
  if (existing) throw createHttpError(400, 'A coupon with this code already exists!');

  const coupon = await prisma.coupon.create({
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
  return res.status(201).json(formatResponse(true, 'Coupon created successfully!', coupon));
});

router.post('/apply', validateBody(couponSchemas.apply), async (req, res) => {
  const code = req.body.code.toUpperCase();
  const coupon = await prisma.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) throw createHttpError(404, 'Invalid or inactive coupon code!');
  if (new Date() > new Date(coupon.expiryDate)) throw createHttpError(400, 'This coupon code has expired!');
  if (coupon.timesUsed >= coupon.usageLimit) throw createHttpError(400, 'Coupon usage limit reached!');
  if (req.body.cartAmount < coupon.minOrderValue) {
    throw createHttpError(400, `Minimum order amount of ₹${coupon.minOrderValue} required.`);
  }

  let discountAmount =
    coupon.discountType === 'PERCENTAGE'
      ? (req.body.cartAmount * coupon.discountValue) / 100
      : coupon.discountValue;

  if (coupon.discountType === 'PERCENTAGE' && coupon.maxDiscountAmount) {
    discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
  }
  discountAmount = Math.min(discountAmount, req.body.cartAmount);

  return res.status(200).json(
    formatResponse(true, 'Coupon applied successfully!', {
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountAmount,
      originalAmount: req.body.cartAmount,
      finalAmount: req.body.cartAmount - discountAmount
    })
  );
});

router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  await prisma.coupon.delete({ where: { id } });
  return res.status(200).json(formatResponse(true, 'Coupon deleted successfully!'));
});

export default router;
