import { Router } from 'express';
import { prisma } from '../db/prisma';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/analytics', verifyToken, requireAdmin, async (_req, res) => {
  const [paidOrders, totalOrders, totalUsers, totalProducts, lowStockProductsCount, recentOrders, topProducts] =
    await Promise.all([
      prisma.order.findMany({ where: { paymentStatus: 'PAID' } }),
      prisma.order.count(),
      prisma.user.count({ where: { role: { not: 'ADMIN' } } }),
      prisma.product.count(),
      prisma.product.count({ where: { stock: { lte: 5 } } }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { username: true, email: true } } }
      }),
      prisma.product.findMany({
        take: 5,
        orderBy: { orderItems: { _count: 'desc' } },
        include: { category: true }
      })
    ]);

  const totalRevenue = paidOrders.reduce((sum, order) => sum + order.finalAmount, 0);

  return res.status(200).json(
    formatResponse(true, 'Admin Dashboard Analytics fetched successfully', {
      overview: {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        totalOrders,
        paidOrdersCount: paidOrders.length,
        totalUsers,
        totalProducts,
        lowStockProductsCount
      },
      recentOrders,
      topProducts
    })
  );
});

export default router;
