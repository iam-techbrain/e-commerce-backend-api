"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const http_errors_1 = __importDefault(require("http-errors"));
const prisma_1 = require("../db/prisma");
const slug_1 = require("../lib/slug");
const auth_middleware_1 = require("../middleware/auth.middleware");
const upload_middleware_1 = require("../middleware/upload.middleware");
const validate_middleware_1 = require("../middleware/validate.middleware");
const schemas_1 = require("../validators/schemas");
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
router.get('/', async (req, res) => {
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const subcategories = await prisma_1.prisma.subCategory.findMany({
        where: categoryId ? { categoryId } : {},
        include: {
            category: { select: { id: true, name: true } },
            _count: { select: { products: true } }
        },
        orderBy: { name: 'asc' }
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Subcategories fetched successfully', subcategories));
});
router.get('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const sub = await prisma_1.prisma.subCategory.findUnique({
        where: { id },
        include: { category: true, products: { include: { brand: true, variants: true } } }
    });
    if (!sub)
        throw (0, http_errors_1.default)(404, 'Subcategory not found!');
    return res.status(200).json((0, response_1.formatResponse)(true, 'Subcategory details fetched', sub));
});
router.post('/', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, upload_middleware_1.upload.single('image'), (0, validate_middleware_1.validateBody)(schemas_1.subCategorySchemas.create), async (req, res) => {
    const parent = await prisma_1.prisma.category.findUnique({ where: { id: req.body.categoryId } });
    if (!parent)
        throw (0, http_errors_1.default)(404, 'Parent Category not found!');
    const file = req.file;
    const sub = await prisma_1.prisma.subCategory.create({
        data: {
            name: req.body.name,
            slug: (0, slug_1.toSlug)(req.body.name),
            description: req.body.description ?? null,
            categoryId: req.body.categoryId,
            imageUrl: file ? file.relativeUrl || `/uploads/${file.filename}` : req.body.imageUrl ?? null
        },
        include: { category: { select: { id: true, name: true } } }
    });
    return res.status(201).json((0, response_1.formatResponse)(true, 'Subcategory created successfully!', sub));
});
router.put('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, upload_middleware_1.upload.single('image'), (0, validate_middleware_1.validateBody)(schemas_1.subCategorySchemas.update), async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma_1.prisma.subCategory.findUnique({ where: { id } });
    if (!existing)
        throw (0, http_errors_1.default)(404, 'Subcategory not found!');
    const file = req.file;
    const updateData = { ...req.body };
    if (req.body.name)
        updateData.slug = (0, slug_1.toSlug)(req.body.name);
    if (file)
        updateData.imageUrl = file.relativeUrl || `/uploads/${file.filename}`;
    const updated = await prisma_1.prisma.subCategory.update({ where: { id }, data: updateData });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Subcategory updated successfully!', updated));
});
router.delete('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const sub = await prisma_1.prisma.subCategory.findUnique({
        where: { id },
        include: { _count: { select: { products: true } } }
    });
    if (!sub)
        throw (0, http_errors_1.default)(404, 'Subcategory not found!');
    if (sub._count.products > 0) {
        throw (0, http_errors_1.default)(400, `Cannot delete subcategory with ${sub._count.products} products.`);
    }
    await prisma_1.prisma.subCategory.delete({ where: { id } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Subcategory deleted successfully!'));
});
exports.default = router;
//# sourceMappingURL=subcategory.routes.js.map