import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { toSlug } from '../lib/slug';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { attributeSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/', async (_req, res) => {
  const attributes = await prisma.attribute.findMany({
    include: { values: { orderBy: { id: 'asc' } } },
    orderBy: { name: 'asc' }
  });
  return res.status(200).json(formatResponse(true, 'Master attributes fetched successfully', attributes));
});

router.post('/', verifyToken, requireAdmin, validateBody(attributeSchemas.create), async (req, res) => {
  const slug = toSlug(req.body.name);
  const existing = await prisma.attribute.findFirst({
    where: { OR: [{ name: req.body.name }, { slug }] }
  });
  if (existing) throw createHttpError(400, `Attribute "${req.body.name}" already exists!`);

  const attribute = await prisma.attribute.create({
    data: { name: req.body.name, slug }
  });

  if (Array.isArray(req.body.values)) {
    for (const item of req.body.values) {
      const valStr = typeof item === 'string' ? item : item.value;
      const colorCode = typeof item === 'object' ? item.colorCode ?? null : null;
      await prisma.attributeValue
        .create({ data: { attributeId: attribute.id, value: valStr, colorCode } })
        .catch(() => {});
    }
  }

  const full = await prisma.attribute.findUnique({ where: { id: attribute.id }, include: { values: true } });
  return res.status(201).json(formatResponse(true, 'Master Attribute created successfully!', full));
});

router.post('/:id/values', verifyToken, requireAdmin, validateBody(attributeSchemas.addValue), async (req, res) => {
  const attributeId = Number(req.params.id);
  const attribute = await prisma.attribute.findUnique({ where: { id: attributeId } });
  if (!attribute) throw createHttpError(404, 'Attribute not found!');

  const existing = await prisma.attributeValue.findUnique({
    where: { attributeId_value: { attributeId, value: req.body.value } }
  });
  if (existing) throw createHttpError(400, `Value "${req.body.value}" already exists!`);

  const created = await prisma.attributeValue.create({
    data: { attributeId, value: req.body.value, colorCode: req.body.colorCode ?? null }
  });
  return res.status(201).json(formatResponse(true, 'Value added successfully!', created));
});

router.delete('/values/:valueId', verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.valueId);
  const val = await prisma.attributeValue.findUnique({ where: { id } });
  if (!val) throw createHttpError(404, 'Attribute value not found!');
  await prisma.attributeValue.delete({ where: { id } });
  return res.status(200).json(formatResponse(true, 'Attribute value deleted successfully!'));
});

router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const attr = await prisma.attribute.findUnique({ where: { id } });
  if (!attr) throw createHttpError(404, 'Attribute not found!');
  await prisma.attribute.delete({ where: { id } });
  return res.status(200).json(formatResponse(true, `Attribute "${attr.name}" deleted successfully!`));
});

export default router;
