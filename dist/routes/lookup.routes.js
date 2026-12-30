"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const http_errors_1 = __importDefault(require("http-errors"));
const prisma_1 = require("../db/prisma");
const auth_middleware_1 = require("../middleware/auth.middleware");
const validate_middleware_1 = require("../middleware/validate.middleware");
const schemas_1 = require("../validators/schemas");
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
router.get('/', async (req, res) => {
    const group = typeof req.query.group === 'string' ? req.query.group : undefined;
    const lookups = await prisma_1.prisma.lookupOption.findMany({
        where: group ? { group } : {},
        orderBy: [{ group: 'asc' }, { value: 'asc' }]
    });
    if (req.query.grouped === 'true') {
        const grouped = {};
        for (const item of lookups) {
            if (!grouped[item.group])
                grouped[item.group] = [];
            grouped[item.group].push(item);
        }
        return res.status(200).json((0, response_1.formatResponse)(true, 'Grouped lookups fetched', grouped));
    }
    return res.status(200).json((0, response_1.formatResponse)(true, 'Lookups fetched successfully', lookups));
});
router.post('/', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, (0, validate_middleware_1.validateBody)(schemas_1.lookupSchemas.create), async (req, res) => {
    const existing = await prisma_1.prisma.lookupOption.findUnique({
        where: { group_value: { group: req.body.group, value: req.body.value } }
    });
    if (existing)
        throw (0, http_errors_1.default)(400, 'This option already exists!');
    const created = await prisma_1.prisma.lookupOption.create({ data: req.body });
    return res.status(201).json((0, response_1.formatResponse)(true, 'Lookup option added successfully!', created));
});
router.put('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, (0, validate_middleware_1.validateBody)(schemas_1.lookupSchemas.update), async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma_1.prisma.lookupOption.findUnique({ where: { id } });
    if (!existing)
        throw (0, http_errors_1.default)(404, 'Option not found!');
    const updated = await prisma_1.prisma.lookupOption.update({ where: { id }, data: req.body });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Option updated successfully!', updated));
});
router.delete('/:id', auth_middleware_1.verifyToken, auth_middleware_1.requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma_1.prisma.lookupOption.findUnique({ where: { id } });
    if (!existing)
        throw (0, http_errors_1.default)(404, 'Option not found!');
    await prisma_1.prisma.lookupOption.delete({ where: { id } });
    return res.status(200).json((0, response_1.formatResponse)(true, 'Option deleted successfully!'));
});
exports.default = router;
//# sourceMappingURL=lookup.routes.js.map