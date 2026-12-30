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
router.get('/', async (_req, res) => {
    const cached = await (0, redis_1.cacheGet)('categories:all');
    if (cached) {
        return res.status(200).json((0, response_1.formatResponse)(true, 'Categories fetched successfully', cached));
    }
    const categories = await prisma_1.prisma.category.findMany({
        include: {
            subcategories: { include: { _count: { select: { products: true } } } },
            _count: { select: { products: true, subcategories: true } }
        },
        orderBy: { name: 'asc' }
    });
    await (0, redis_1.cacheSet)('categories:all', categories, 120);
    return res.status(200).json((0, response_1.formatResponse)(true, 'Categories fetched successfully', categories));
});
router.get('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const category = await prisma_1.prisma.category.findUnique({
        where: { id },
        include: {
            subcategories: { include: { _count: { select: { products: true } } } },
            products: { include: { brand: true, variants: true, subCategory: true } },
            _count: { select: { products: true, subcategories: true } }
        }
    });
    if (!category)
        throw (0, http_errors_1.default)(404, 'Category not found!');
    return res.status(200).json((0, response_1.formatResponse)(true, 'Category details fetched', category));
});
router.post('/', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, upload_middleware_1.upload.category.single('image'), (0, validate_middleware_1.validateBody)(schemas_1.categorySchemas.create), async (req, res) => {
    const existing = await prisma_1.prisma.category.findFirst({
        where: { name: { equals: req.body.name, mode: 'insensitive' } }
    });
    if (existing) {
        throw (0, http_errors_1.default)(400, `A category with the name "${existing.name}" already exists!`);
    }
    const file = req.file;
    const imageUrl = file ? file.relativeUrl || `/uploads/categories/${file.filename}` : req.body.imageUrl ?? null;
    const category = await prisma_1.prisma.category.create({
        data: {
            name: req.body.name,
            slug: (0, slug_1.toSlug)(req.body.name),
            description: req.body.description ?? null,
            imageUrl
        }
    });
    await (0, redis_1.cacheDelByPrefix)('categories:');
    return res.status(201).json((0, response_1.formatResponse)(true, 'Category created successfully!', category));
});
router.put('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, upload_middleware_1.upload.category.single('image'), (0, validate_middleware_1.validateBody)(schemas_1.categorySchemas.update), async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma_1.prisma.category.findUnique({ where: { id } });
    if (!existing)
        throw (0, http_errors_1.default)(404, 'Category not found!');
    const file = req.file;
    const updateData = { ...req.body };
    if (req.body.name)
        updateData.slug = (0, slug_1.toSlug)(req.body.name);
    if (file)
        updateData.imageUrl = file.relativeUrl || `/uploads/categories/${file.filename}`;
    const updated = await prisma_1.prisma.category.update({ where: { id }, data: updateData });
    await (0, redis_1.cacheDelByPrefix)('categories:');
    return res.status(200).json((0, response_1.formatResponse)(true, 'Category updated successfully!', updated));
});
router.delete('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const category = await prisma_1.prisma.category.findUnique({
        where: { id },
        include: { _count: { select: { products: true, subcategories: true } } }
    });
    if (!category)
        throw (0, http_errors_1.default)(404, 'Category not found!');
    if (category._count.subcategories > 0) {
        throw (0, http_errors_1.default)(400, `Cannot delete category with ${category._count.subcategories} subcategories.`);
    }
    if (category._count.products > 0) {
        throw (0, http_errors_1.default)(400, `Cannot delete category with ${category._count.products} products.`);
    }
    await prisma_1.prisma.category.delete({ where: { id } });
    await (0, redis_1.cacheDelByPrefix)('categories:');
    return res.status(200).json((0, response_1.formatResponse)(true, 'Category deleted successfully!'));
});
exports.default = router;
//# sourceMappingURL=category.routes.js.map