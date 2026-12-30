import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { verifyToken } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { reviewSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/product/:productId', async (req, res) => {
  const productId = Number(req.params.productId);
  const reviews = await prisma.review.findMany({
    where: { productId },
    include: { user: { select: { username: true } } },
    orderBy: { createdAt: 'desc' }
  });
  const avgRating =
    reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;

  return res.status(200).json(
    formatResponse(true, 'Product reviews fetched', {
      totalReviews: reviews.length,
      averageRating: Math.round(avgRating * 10) / 10,
      reviews
    })
  );
});

router.post('/', verifyToken, validateBody(reviewSchemas.add), async (req, res) => {
  const userId = req.user!.id;
  const { productId, rating, comment } = req.body;

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw createHttpError(404, 'Product not found!');

  const existing = await prisma.review.findFirst({ where: { userId, productId } });
  if (existing) {
    const updated = await prisma.review.update({
      where: { id: existing.id },
      data: { rating, comment }
    });
    return res.status(200).json(formatResponse(true, 'Review updated successfully!', updated));
  }

  const review = await prisma.review.create({
    data: { userId, productId, rating, comment },
    include: { user: { select: { username: true } } }
  });
  return res.status(201).json(formatResponse(true, 'Review added successfully!', review));
});

router.delete('/:id', verifyToken, async (req, res) => {
  const id = Number(req.params.id);
  const review = await prisma.review.findFirst({ where: { id, userId: req.user!.id } });
  if (!review) throw createHttpError(404, 'Review not found or does not belong to you!');
  await prisma.review.delete({ where: { id } });
  return res.status(200).json(formatResponse(true, 'Review deleted successfully!'));
});

export default router;
