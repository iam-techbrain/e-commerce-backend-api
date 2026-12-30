import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { toSlug } from '../lib/slug';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { upload, type UploadedImageFile } from '../middleware/upload.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { subCategorySchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/', async (req, res) => {
  const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
  const subcategories = await prisma.subCategory.findMany({
    where: categoryId ? { categoryId } : {},
    include: {
      category: { select: { id: true, name: true } },
      _count: { select: { products: true } }
    },
    orderBy: { name: 'asc' }
  });
  return res.status(200).json(formatResponse(true, 'Subcategories fetched successfully', subcategories));
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const sub = await prisma.subCategory.findUnique({
    where: { id },
    include: { category: true, products: { include: { brand: true, variants: true } } }
  });
  if (!sub) throw createHttpError(404, 'Subcategory not found!');
  return res.status(200).json(formatResponse(true, 'Subcategory details fetched', sub));
});

router.post(
  '/',
  verifyToken,
  requireAdmin,
  upload.single('image'),
  validateBody(subCategorySchemas.create),
  async (req, res) => {
    const parent = await prisma.category.findUnique({ where: { id: req.body.categoryId } });
    if (!parent) throw createHttpError(404, 'Parent Category not found!');

    const file = req.file as UploadedImageFile | undefined;
    const sub = await prisma.subCategory.create({
      data: {
        name: req.body.name,
        slug: toSlug(req.body.name),
        description: req.body.description ?? null,
        categoryId: req.body.categoryId,
        imageUrl: file ? file.relativeUrl || `/uploads/${file.filename}` : req.body.imageUrl ?? null
      },
      include: { category: { select: { id: true, name: true } } }
    });
    return res.status(201).json(formatResponse(true, 'Subcategory created successfully!', sub));
  }
);

router.put(
  '/:id',
  verifyToken,
  requireAdmin,
  upload.single('image'),
  validateBody(subCategorySchemas.update),
  async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.subCategory.findUnique({ where: { id } });
    if (!existing) throw createHttpError(404, 'Subcategory not found!');

    const file = req.file as UploadedImageFile | undefined;
    const updateData: Record<string, unknown> = { ...req.body };
    if (req.body.name) updateData.slug = toSlug(req.body.name);
    if (file) updateData.imageUrl = file.relativeUrl || `/uploads/${file.filename}`;

    const updated = await prisma.subCategory.update({ where: { id }, data: updateData });
    return res.status(200).json(formatResponse(true, 'Subcategory updated successfully!', updated));
  }
);

router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const sub = await prisma.subCategory.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } }
  });
  if (!sub) throw createHttpError(404, 'Subcategory not found!');
  if (sub._count.products > 0) {
    throw createHttpError(400, `Cannot delete subcategory with ${sub._count.products} products.`);
  }
  await prisma.subCategory.delete({ where: { id } });
  return res.status(200).json(formatResponse(true, 'Subcategory deleted successfully!'));
});

export default router;
