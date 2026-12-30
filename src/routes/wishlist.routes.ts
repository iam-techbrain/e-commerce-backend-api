import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { verifyToken } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { wishlistSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/', verifyToken, async (req, res) => {
  const wishlist = await prisma.wishlist.findMany({
    where: { userId: req.user!.id },
    include: { product: { include: { category: true } } },
    orderBy: { createdAt: 'desc' }
  });
  return res.status(200).json(formatResponse(true, 'User wishlist fetched successfully', wishlist));
});

router.post('/toggle', verifyToken, validateBody(wishlistSchemas.toggle), async (req, res) => {
  const userId = req.user!.id;
  const { productId } = req.body;

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw createHttpError(404, 'Product not found!');

  const existing = await prisma.wishlist.findUnique({
    where: { userId_productId: { userId, productId } }
  });

  if (existing) {
    await prisma.wishlist.delete({ where: { id: existing.id } });
    return res.status(200).json(formatResponse(true, 'Product removed from wishlist!', { isWishlisted: false }));
  }

  const created = await prisma.wishlist.create({
    data: { userId, productId },
    include: { product: true }
  });
  return res
    .status(201)
    .json(formatResponse(true, 'Product added to wishlist!', { isWishlisted: true, wishlist: created }));
});

export default router;
