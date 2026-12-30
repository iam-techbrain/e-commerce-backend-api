import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { toSlug } from '../lib/slug';
import { cacheDelByPrefix, cacheGet, cacheSet } from '../lib/redis';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { upload, type UploadedImageFile } from '../middleware/upload.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { productSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();
const allowedSortFields = ['createdAt', 'updatedAt', 'price', 'mrp', 'stock', 'name'] as const;

router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
  const subCategoryId = req.query.subCategoryId ? Number(req.query.subCategoryId) : undefined;
  const brandId = req.query.brandId ? Number(req.query.brandId) : undefined;
  const rawSortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'createdAt';
  const sortBy = allowedSortFields.includes(rawSortBy as (typeof allowedSortFields)[number])
    ? rawSortBy
    : 'createdAt';
  const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';

  const cacheKey = `products:${page}:${limit}:${search}:${categoryId ?? ''}:${subCategoryId ?? ''}:${brandId ?? ''}:${sortBy}:${sortOrder}`;
  const cached = await cacheGet<{ data: unknown[]; pagination: any }>(cacheKey);
  if (cached) {
    return res
      .status(200)
      .json(formatResponse(true, 'Products fetched successfully', cached.data, null, cached.pagination));
  }

  const where = {
    ...(categoryId && { categoryId }),
    ...(subCategoryId && { subCategoryId }),
    ...(brandId && { brandId }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' as const } },
        { description: { contains: search, mode: 'insensitive' as const } },
        { brandName: { contains: search, mode: 'insensitive' as const } }
      ]
    })
  };

  const [totalCount, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: { category: true, subCategory: true, brand: true, variants: true }
    })
  ]);

  const totalPages = Math.ceil(totalCount / limit);
  const pagination = {
    currentPage: page,
    limit,
    totalCount,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1
  };

  const formatted = products.map((p) => {
    let specs: unknown = p.specifications;
    if (typeof specs === 'string') {
      try {
        specs = JSON.parse(specs);
      } catch {
        // Keep raw string if invalid JSON
      }
    }
    return { ...p, specifications: specs };
  });

  await cacheSet(cacheKey, { data: formatted, pagination }, 60);
  return res
    .status(200)
    .json(formatResponse(true, 'Products fetched successfully with pagination', formatted, null, pagination));
});

router.get('/low-stock', verifyToken, requireAdmin, async (req, res) => {
  const threshold = req.query.threshold ? Number(req.query.threshold) : 5;
  const lowStock = await prisma.product.findMany({
    where: { stock: { lte: threshold } },
    include: { category: true, brand: true, variants: true },
    orderBy: { stock: 'asc' }
  });
  return res
    .status(200)
    .json(formatResponse(true, `Low stock products fetched (Threshold <= ${threshold})`, lowStock));
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      brand: true,
      variants: true,
      reviews: { include: { user: { select: { username: true } } } }
    }
  });
  if (!product) throw createHttpError(404, 'Product not found!');

  let specs: unknown = product.specifications;
  if (typeof specs === 'string') {
    try {
      specs = JSON.parse(specs);
    } catch {
      // Keep raw string
    }
  }
  return res.status(200).json(formatResponse(true, 'Product details fetched', { ...product, specifications: specs }));
});

router.post(
  '/',
  verifyToken,
  requireAdmin,
  upload.product.single('image'),
  validateBody(productSchemas.create),
  async (req, res) => {
    const categoryExists = await prisma.category.findUnique({ where: { id: req.body.categoryId } });
    if (!categoryExists) throw createHttpError(404, 'The provided Category ID does not exist!');

    const file = req.file as UploadedImageFile | undefined;
    const imageUrl = file ? file.relativeUrl || `/uploads/products/${file.filename}` : req.body.imageUrl ?? null;

    let brandName = req.body.brandName ?? null;
    if (req.body.brandId) {
      const brand = await prisma.brand.findUnique({ where: { id: req.body.brandId } });
      if (brand) brandName = brand.name;
    }

    const specs =
      req.body.specifications && typeof req.body.specifications === 'object'
        ? JSON.stringify(req.body.specifications)
        : (req.body.specifications ?? null);

    const imagesJson = Array.isArray(req.body.images)
      ? JSON.stringify(req.body.images)
      : (req.body.images ?? (imageUrl ? JSON.stringify([imageUrl]) : null));

    const product = await prisma.product.create({
      data: {
        name: req.body.name,
        slug: `${toSlug(req.body.name)}-${Date.now()}`,
        sku: req.body.sku || `SKU-${Date.now()}`,
        description: req.body.description ?? null,
        mrp: req.body.mrp ?? null,
        price: req.body.price,
        stock: req.body.stock ?? 0,
        imageUrl,
        images: imagesJson,
        hasVariants: Boolean(req.body.hasVariants),
        categoryId: req.body.categoryId,
        subCategoryId: req.body.subCategoryId ?? null,
        brandId: req.body.brandId ?? null,
        brandName,
        specifications: specs
      },
      include: { category: true, brand: true, variants: true }
    });

    await cacheDelByPrefix('products:');
    return res.status(201).json(formatResponse(true, 'Product created successfully!', product));
  }
);

router.put(
  '/:id',
  verifyToken,
  requireAdmin,
  upload.product.single('image'),
  validateBody(productSchemas.update),
  async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw createHttpError(404, 'Product not found!');

    const file = req.file as UploadedImageFile | undefined;
    const updateData: Record<string, unknown> = { ...req.body };
    if (req.body.name) updateData.slug = `${toSlug(req.body.name)}-${id}`;
    if (file) updateData.imageUrl = file.relativeUrl || `/uploads/products/${file.filename}`;
    if (req.body.specifications && typeof req.body.specifications === 'object') {
      updateData.specifications = JSON.stringify(req.body.specifications);
    }
    if (Array.isArray(req.body.images)) {
      updateData.images = JSON.stringify(req.body.images);
    }

    const updated = await prisma.product.update({
      where: { id },
      data: updateData,
      include: { category: true, subCategory: true, brand: true, variants: true }
    });

    await cacheDelByPrefix('products:');
    return res.status(200).json(formatResponse(true, 'Product updated successfully!', updated));
  }
);

router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw createHttpError(404, 'Product not found!');
  await prisma.product.delete({ where: { id } });
  await cacheDelByPrefix('products:');
  return res.status(200).json(formatResponse(true, 'Product deleted successfully!'));
});

export default router;
