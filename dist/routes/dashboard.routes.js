"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../db/prisma");
const auth_middleware_1 = require("../middleware/auth.middleware");
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
router.get('/analytics', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (_req, res) => {
    const [paidOrders, totalOrders, totalUsers, totalProducts, lowStockProductsCount, recentOrders, topProducts] = await Promise.all([
        prisma_1.prisma.order.findMany({ where: { paymentStatus: 'PAID' } }),
        prisma_1.prisma.order.count(),
        prisma_1.prisma.user.count({ where: { role: { not: 'ADMIN' } } }),
        prisma_1.prisma.product.count(),
        prisma_1.prisma.product.count({ where: { stock: { lte: 5 } } }),
        prisma_1.prisma.order.findMany({
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: { user: { select: { username: true, email: true } } }
        }),
        prisma_1.prisma.product.findMany({
            take: 5,
            orderBy: { orderItems: { _count: 'desc' } },
            include: { category: true }
        })
    ]);
    const totalRevenue = paidOrders.reduce((sum, order) => sum + order.finalAmount, 0);
    return res.status(200).json((0, response_1.formatResponse)(true, 'Admin Dashboard Analytics fetched successfully', {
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
    }));
});
exports.default = router;
//# sourceMappingURL=dashboard.routes.js.map