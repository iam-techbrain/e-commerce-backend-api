import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { toSlug } from '../lib/slug';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { upload, type UploadedImageFile } from '../middleware/upload.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { brandSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/', async (_req, res) => {
  const brands = await prisma.brand.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: { name: 'asc' }
  });
  return res.status(200).json(formatResponse(true, 'Brands fetched successfully', brands));
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const brand = await prisma.brand.findUnique({ where: { id }, include: { products: true } });
  if (!brand) throw createHttpError(404, 'Brand not found!');
  return res.status(200).json(formatResponse(true, 'Brand details fetched', brand));
});

router.post(
  '/',
  verifyToken,
  requireAdmin,
  upload.brand.single('logo'),
  validateBody(brandSchemas.create),
  async (req, res) => {
    const existing = await prisma.brand.findFirst({
      where: { name: { equals: req.body.name, mode: 'insensitive' } }
    });
    if (existing) throw createHttpError(400, `A brand named "${existing.name}" already exists!`);

    const file = req.file as UploadedImageFile | undefined;
    const brand = await prisma.brand.create({
      data: {
        name: req.body.name,
        slug: toSlug(req.body.name),
        description: req.body.description ?? null,
        logoUrl: file ? file.relativeUrl || `/uploads/brands/${file.filename}` : req.body.logoUrl ?? null
      }
    });
    return res.status(201).json(formatResponse(true, 'Brand created successfully!', brand));
  }
);

router.put(
  '/:id',
  verifyToken,
  requireAdmin,
  upload.brand.single('logo'),
  validateBody(brandSchemas.update),
  async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.brand.findUnique({ where: { id } });
    if (!existing) throw createHttpError(404, 'Brand not found!');

    const file = req.file as UploadedImageFile | undefined;
    const updateData: Record<string, unknown> = { ...req.body };
    if (req.body.name) updateData.slug = toSlug(req.body.name);
    if (file) updateData.logoUrl = file.relativeUrl || `/uploads/brands/${file.filename}`;

    const updated = await prisma.brand.update({ where: { id }, data: updateData });
    return res.status(200).json(formatResponse(true, 'Brand updated successfully!', updated));
  }
);

router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const brand = await prisma.brand.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } }
  });
  if (!brand) throw createHttpError(404, 'Brand not found!');
  if (brand._count.products > 0) {
    throw createHttpError(400, `Cannot delete brand with ${brand._count.products} products.`);
  }
  await prisma.brand.delete({ where: { id } });
  return res.status(200).json(formatResponse(true, 'Brand deleted successfully!'));
});

export default router;
