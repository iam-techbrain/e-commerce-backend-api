"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const http_errors_1 = __importDefault(require("http-errors"));
const prisma_1 = require("../db/prisma");
const slug_1 = require("../lib/slug");
const redis_1 = require("../lib/redis");
const auth_middleware_1 = require("../middleware/auth.middleware");
const upload_middleware_1 = require("../middleware/upload.middleware");
const validate_middleware_1 = require("../middleware/validate.middleware");
const schemas_1 = require("../validators/schemas");
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
const allowedSortFields = ['createdAt', 'updatedAt', 'price', 'mrp', 'stock', 'name'];
router.get('/', async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const subCategoryId = req.query.subCategoryId ? Number(req.query.subCategoryId) : undefined;
    const brandId = req.query.brandId ? Number(req.query.brandId) : undefined;
    const rawSortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'createdAt';
    const sortBy = allowedSortFields.includes(rawSortBy)
        ? rawSortBy
        : 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';
    const cacheKey = `products:${page}:${limit}:${search}:${categoryId ?? ''}:${subCategoryId ?? ''}:${brandId ?? ''}:${sortBy}:${sortOrder}`;
    const cached = await (0, redis_1.cacheGet)(cacheKey);
    if (cached) {
        return res
            .status(200)
            .json((0, response_1.formatResponse)(true, 'Products fetched successfully', cached.data, null, cached.pagination));
    }
    const where = {
        ...(categoryId && { categoryId }),
        ...(subCategoryId && { subCategoryId }),
        ...(brandId && { brandId }),
        ...(search && {
            OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
                { brandName: { contains: search, mode: 'insensitive' } }
            ]
        })
    };
    const [totalCount, products] = await Promise.all([
        prisma_1.prisma.product.count({ where }),
        prisma_1.prisma.product.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { [sortBy]: sortOrder },
            include: { category: true, subCategory: true, brand: true, variants: true }
        })
    ]);
    const totalPages = Math.ceil(totalCount / limit);
    const pagination = {
        currentPage: page,
        limit,
        totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
    };
    const formatted = products.map((p) => {
        let specs = p.specifications;
        if (typeof specs === 'string') {
            try {
                specs = JSON.parse(specs);
            }
            catch {
                // Keep raw string if invalid JSON
            }
        }
        return { ...p, specifications: specs };
    });
    await (0, redis_1.cacheSet)(cacheKey, { data: formatted, pagination }, 60);
    return res
        .status(200)
        .json((0, response_1.formatResponse)(true, 'Products fetched successfully with pagination', formatted, null, pagination));
});
router.get('/low-stock', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const threshold = req.query.threshold ? Number(req.query.threshold) : 5;
    const lowStock = await prisma_1.prisma.product.findMany({
        where: { stock: { lte: threshold } },
        include: { category: true, brand: true, variants: true },
        orderBy: { stock: 'asc' }
    });
    return res
        .status(200)
        .json((0, response_1.formatResponse)(true, `Low stock products fetched (Threshold <= ${threshold})`, lowStock));
});
router.get('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const product = await prisma_1.prisma.product.findUnique({
        where: { id },
        include: {
            category: true,
            brand: true,
            variants: true,
            reviews: { include: { user: { select: { username: true } } } }
        }
    });
    if (!product)
        throw (0, http_errors_1.default)(404, 'Product not found!');
    let specs = product.specifications;
    if (typeof specs === 'string') {
        try {
            specs = JSON.parse(specs);
        }
        catch {
            // Keep raw string
        }
    }
    return res.status(200).json((0, response_1.formatResponse)(true, 'Product details fetched', { ...product, specifications: specs }));
});
router.post('/', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, upload_middleware_1.upload.product.single('image'), (0, validate_middleware_1.validateBody)(schemas_1.productSchemas.create), async (req, res) => {
    const categoryExists = await prisma_1.prisma.category.findUnique({ where: { id: req.body.categoryId } });
    if (!categoryExists)
        throw (0, http_errors_1.default)(404, 'The provided Category ID does not exist!');
    const file = req.file;
    const imageUrl = file ? file.relativeUrl || `/uploads/products/${file.filename}` : req.body.imageUrl ?? null;
    let brandName = req.body.brandName ?? null;
    if (req.body.brandId) {
        const brand = await prisma_1.prisma.brand.findUnique({ where: { id: req.body.brandId } });
        if (brand)
            brandName = brand.name;
    }
    const specs = req.body.specifications && typeof req.body.specifications === 'object'
        ? JSON.stringify(req.body.specifications)
        : (req.body.specifications ?? null);
    const imagesJson = Array.isArray(req.body.images)
        ? JSON.stringify(req.body.images)
        : (req.body.images ?? (imageUrl ? JSON.stringify([imageUrl]) : null));
    const product = await prisma_1.prisma.product.create({
        data: {
            name: req.body.name,
            slug: `${(0, slug_1.toSlug)(req.body.name)}-${Date.now()}`,
            sku: req.body.sku || `SKU-${Date.now()}`,
            description: req.body.description ?? null,
            mrp: req.body.mrp ?? null,
            price: req.body.price,
            stock: req.body.stock ?? 0,
            imageUrl,
            images: imagesJson,
            hasVariants: Boolean(req.body.hasVariants),
            categoryId: req.body.categoryId,
            subCategoryId: req.body.subCategoryId ?? null,
            brandId: req.body.brandId ?? null,
            brandName,
            specifications: specs
        },
        include: { category: true, brand: true, variants: true }
    });
    await (0, redis_1.cacheDelByPrefix)('products:');
    return res.status(201).json((0, response_1.formatResponse)(true, 'Product created successfully!', product));
});
router.put('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, upload_middleware_1.upload.product.single('image'), (0, validate_middleware_1.validateBody)(schemas_1.productSchemas.update), async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma_1.prisma.product.findUnique({ where: { id } });
    if (!existing)
        throw (0, http_errors_1.default)(404, 'Product not found!');
    const file = req.file;
    const updateData = { ...req.body };
    if (req.body.name)
        updateData.slug = `${(0, slug_1.toSlug)(req.body.name)}-${id}`;
    if (file)
        updateData.imageUrl = file.relativeUrl || `/uploads/products/${file.filename}`;
    if (req.body.specifications && typeof req.body.specifications === 'object') {
        updateData.specifications = JSON.stringify(req.body.specifications);
    }
    if (Array.isArray(req.body.images)) {
        updateData.images = JSON.stringify(req.body.images);
    }
    const updated = await prisma_1.prisma.product.update({
        where: { id },
        data: updateData,
        include: { category: true, subCategory: true, brand: true, variants: true }
    });
    await (0, redis_1.cacheDelByPrefix)('products:');
    return res.status(200).json((0, response_1.formatResponse)(true, 'Product updated successfully!', updated));
});
router.delete('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma_1.prisma.product.findUnique({ where: { id } });
    if (!existing)
        throw (0, http_errors_1.default)(404, 'Product not found!');
    await prisma_1.prisma.product.delete({ where: { id } });
    await (0, redis_1.cacheDelByPrefix)('products:');
    return res.status(200).json((0, response_1.formatResponse)(true, 'Product deleted successfully!'));
});
exports.default = router;
//# sourceMappingURL=product.routes.js.map