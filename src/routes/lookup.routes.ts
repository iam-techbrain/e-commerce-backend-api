import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { lookupSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/', async (req, res) => {
  const group = typeof req.query.group === 'string' ? req.query.group : undefined;
  const lookups = await prisma.lookupOption.findMany({
    where: group ? { group } : {},
    orderBy: [{ group: 'asc' }, { value: 'asc' }]
  });

  if (req.query.grouped === 'true') {
    const grouped: Record<string, typeof lookups> = {};
    for (const item of lookups) {
      if (!grouped[item.group]) grouped[item.group] = [];
      grouped[item.group].push(item);
    }
    return res.status(200).json(formatResponse(true, 'Grouped lookups fetched', grouped));
  }

  return res.status(200).json(formatResponse(true, 'Lookups fetched successfully', lookups));
});

router.post('/', verifyToken, requireAdmin, validateBody(lookupSchemas.create), async (req, res) => {
  const existing = await prisma.lookupOption.findUnique({
    where: { group_value: { group: req.body.group, value: req.body.value } }
  });
  if (existing) throw createHttpError(400, 'This option already exists!');
  const created = await prisma.lookupOption.create({ data: req.body });
  return res.status(201).json(formatResponse(true, 'Lookup option added successfully!', created));
});

router.put('/:id', verifyToken, requireAdmin, validateBody(lookupSchemas.update), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.lookupOption.findUnique({ where: { id } });
  if (!existing) throw createHttpError(404, 'Option not found!');
  const updated = await prisma.lookupOption.update({ where: { id }, data: req.body });
  return res.status(200).json(formatResponse(true, 'Option updated successfully!', updated));
});

router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.lookupOption.findUnique({ where: { id } });
  if (!existing) throw createHttpError(404, 'Option not found!');
  await prisma.lookupOption.delete({ where: { id } });
  return res.status(200).json(formatResponse(true, 'Option deleted successfully!'));
});

export default router;
