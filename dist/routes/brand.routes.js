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
router.get('/', async (_req, res) => {
    const brands = await prisma_1.prisma.brand.findMany({
        include: { _count: { select: { products: true } } },
        orderBy: { name: 'asc' }
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Brands fetched successfully', brands));
});
router.get('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const brand = await prisma_1.prisma.brand.findUnique({ where: { id }, include: { products: true } });
    if (!brand)
        throw (0, http_errors_1.default)(404, 'Brand not found!');
    return res.status(200).json((0, response_1.formatResponse)(true, 'Brand details fetched', brand));
});
router.post('/', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, upload_middleware_1.upload.brand.single('logo'), (0, validate_middleware_1.validateBody)(schemas_1.brandSchemas.create), async (req, res) => {
    const existing = await prisma_1.prisma.brand.findFirst({
        where: { name: { equals: req.body.name, mode: 'insensitive' } }
    });
    if (existing)
        throw (0, http_errors_1.default)(400, `A brand named "${existing.name}" already exists!`);
    const file = req.file;
    const brand = await prisma_1.prisma.brand.create({
        data: {
            name: req.body.name,
            slug: (0, slug_1.toSlug)(req.body.name),
            description: req.body.description ?? null,
            logoUrl: file ? file.relativeUrl || `/uploads/brands/${file.filename}` : req.body.logoUrl ?? null
        }
    });
    return res.status(201).json((0, response_1.formatResponse)(true, 'Brand created successfully!', brand));
});
router.put('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, upload_middleware_1.upload.brand.single('logo'), (0, validate_middleware_1.validateBody)(schemas_1.brandSchemas.update), async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma_1.prisma.brand.findUnique({ where: { id } });
    if (!existing)
        throw (0, http_errors_1.default)(404, 'Brand not found!');
    const file = req.file;
    const updateData = { ...req.body };
    if (req.body.name)
        updateData.slug = (0, slug_1.toSlug)(req.body.name);
    if (file)
        updateData.logoUrl = file.relativeUrl || `/uploads/brands/${file.filename}`;
    const updated = await prisma_1.prisma.brand.update({ where: { id }, data: updateData });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Brand updated successfully!', updated));
});
router.delete('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const brand = await prisma_1.prisma.brand.findUnique({
        where: { id },
        include: { _count: { select: { products: true } } }
    });
    if (!brand)
        throw (0, http_errors_1.default)(404, 'Brand not found!');
    if (brand._count.products > 0) {
        throw (0, http_errors_1.default)(400, `Cannot delete brand with ${brand._count.products} products.`);
    }
    await prisma_1.prisma.brand.delete({ where: { id } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Brand deleted successfully!'));
});
exports.default = router;
//# sourceMappingURL=brand.routes.js.map