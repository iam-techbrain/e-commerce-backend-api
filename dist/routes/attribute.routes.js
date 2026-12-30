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
const validate_middleware_1 = require("../middleware/validate.middleware");
const schemas_1 = require("../validators/schemas");
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
router.get('/', async (_req, res) => {
    const attributes = await prisma_1.prisma.attribute.findMany({
        include: { values: { orderBy: { id: 'asc' } } },
        orderBy: { name: 'asc' }
    });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Master attributes fetched successfully', attributes));
});
router.post('/', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, (0, validate_middleware_1.validateBody)(schemas_1.attributeSchemas.create), async (req, res) => {
    const slug = (0, slug_1.toSlug)(req.body.name);
    const existing = await prisma_1.prisma.attribute.findFirst({
        where: { OR: [{ name: req.body.name }, { slug }] }
    });
    if (existing)
        throw (0, http_errors_1.default)(400, `Attribute "${req.body.name}" already exists!`);
    const attribute = await prisma_1.prisma.attribute.create({
        data: { name: req.body.name, slug }
    });
    if (Array.isArray(req.body.values)) {
        for (const item of req.body.values) {
            const valStr = typeof item === 'string' ? item : item.value;
            const colorCode = typeof item === 'object' ? item.colorCode ?? null : null;
            await prisma_1.prisma.attributeValue
                .create({ data: { attributeId: attribute.id, value: valStr, colorCode } })
                .catch(() => { });
        }
    }
    const full = await prisma_1.prisma.attribute.findUnique({ where: { id: attribute.id }, include: { values: true } });
    return res.status(201).json((0, response_1.formatResponse)(true, 'Master Attribute created successfully!', full));
});
router.post('/:id/values', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, (0, validate_middleware_1.validateBody)(schemas_1.attributeSchemas.addValue), async (req, res) => {
    const attributeId = Number(req.params.id);
    const attribute = await prisma_1.prisma.attribute.findUnique({ where: { id: attributeId } });
    if (!attribute)
        throw (0, http_errors_1.default)(404, 'Attribute not found!');
    const existing = await prisma_1.prisma.attributeValue.findUnique({
        where: { attributeId_value: { attributeId, value: req.body.value } }
    });
    if (existing)
        throw (0, http_errors_1.default)(400, `Value "${req.body.value}" already exists!`);
    const created = await prisma_1.prisma.attributeValue.create({
        data: { attributeId, value: req.body.value, colorCode: req.body.colorCode ?? null }
    });
    return res.status(201).json((0, response_1.formatResponse)(true, 'Value added successfully!', created));
});
router.delete('/values/:valueId', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const id = Number(req.params.valueId);
    const val = await prisma_1.prisma.attributeValue.findUnique({ where: { id } });
    if (!val)
        throw (0, http_errors_1.default)(404, 'Attribute value not found!');
    await prisma_1.prisma.attributeValue.delete({ where: { id } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Attribute value deleted successfully!'));
});
router.delete('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const attr = await prisma_1.prisma.attribute.findUnique({ where: { id } });
    if (!attr)
        throw (0, http_errors_1.default)(404, 'Attribute not found!');
    await prisma_1.prisma.attribute.delete({ where: { id } });
    return res.status(200).json((0, response_1.formatResponse)(true, `Attribute "${attr.name}" deleted successfully!`));
});
exports.default = router;
//# sourceMappingURL=attribute.routes.js.map