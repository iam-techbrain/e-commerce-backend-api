import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { toSlug } from '../lib/slug';
import { cacheDelByPrefix, cacheGet, cacheSet } from '../lib/redis';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { upload, type UploadedImageFile } from '../middleware/upload.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { categorySchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/', async (_req, res) => {
  const cached = await cacheGet<unknown[]>('categories:all');
  if (cached) {
    return res.status(200).json(formatResponse(true, 'Categories fetched successfully', cached));
  }

  const categories = await prisma.category.findMany({
    include: {
      subcategories: { include: { _count: { select: { products: true } } } },
      _count: { select: { products: true, subcategories: true } }
    },
    orderBy: { name: 'asc' }
  });

  await cacheSet('categories:all', categories, 120);
  return res.status(200).json(formatResponse(true, 'Categories fetched successfully', categories));
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      subcategories: { include: { _count: { select: { products: true } } } },
      products: { include: { brand: true, variants: true, subCategory: true } },
      _count: { select: { products: true, subcategories: true } }
    }
  });
  if (!category) throw createHttpError(404, 'Category not found!');
  return res.status(200).json(formatResponse(true, 'Category details fetched', category));
});

router.post(
  '/',
  verifyToken,
  requireAdmin,
  upload.category.single('image'),
  validateBody(categorySchemas.create),
  async (req, res) => {
    const existing = await prisma.category.findFirst({
      where: { name: { equals: req.body.name, mode: 'insensitive' } }
    });
    if (existing) {
      throw createHttpError(400, `A category with the name "${existing.name}" already exists!`);
    }

    const file = req.file as UploadedImageFile | undefined;
    const imageUrl = file ? file.relativeUrl || `/uploads/categories/${file.filename}` : req.body.imageUrl ?? null;

    const category = await prisma.category.create({
      data: {
        name: req.body.name,
        slug: toSlug(req.body.name),
        description: req.body.description ?? null,
        imageUrl
      }
    });

    await cacheDelByPrefix('categories:');
    return res.status(201).json(formatResponse(true, 'Category created successfully!', category));
  }
);

router.put(
  '/:id',
  verifyToken,
  requireAdmin,
  upload.category.single('image'),
  validateBody(categorySchemas.update),
  async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) throw createHttpError(404, 'Category not found!');

    const file = req.file as UploadedImageFile | undefined;
    const updateData: Record<string, unknown> = { ...req.body };
    if (req.body.name) updateData.slug = toSlug(req.body.name);
    if (file) updateData.imageUrl = file.relativeUrl || `/uploads/categories/${file.filename}`;

    const updated = await prisma.category.update({ where: { id }, data: updateData });
    await cacheDelByPrefix('categories:');
    return res.status(200).json(formatResponse(true, 'Category updated successfully!', updated));
  }
);

router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const category = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true, subcategories: true } } }
  });
  if (!category) throw createHttpError(404, 'Category not found!');
  if (category._count.subcategories > 0) {
    throw createHttpError(400, `Cannot delete category with ${category._count.subcategories} subcategories.`);
  }
  if (category._count.products > 0) {
    throw createHttpError(400, `Cannot delete category with ${category._count.products} products.`);
  }

  await prisma.category.delete({ where: { id } });
  await cacheDelByPrefix('categories:');
  return res.status(200).json(formatResponse(true, 'Category deleted successfully!'));
});

export default router;
