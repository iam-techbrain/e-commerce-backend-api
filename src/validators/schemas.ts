import { z } from 'zod';

const genderEnum = z.enum(['male', 'female', 'MALE', 'FEMALE', 'Male', 'Female']);

export const authSchemas = {
  register: z
    .object({
      username: z.string().trim().min(2).max(50),
      email: z.string().trim().email(),
      password: z.string().min(6).max(100),
      phone: z.string().trim().min(7).max(20),
      gender: genderEnum
    })
    .strict(),
  login: z
    .object({
      email: z.string().trim().email(),
      password: z.string().min(1)
    })
    .strict()
};

export const userSchemas = {
  update: z
    .object({
      username: z.string().trim().min(2).max(50).optional(),
      email: z.string().trim().email().optional(),
      phone: z.string().trim().min(7).max(20).nullable().optional(),
      role: z.enum(['ADMIN', 'CUSTOMER', 'USER']).optional(),
      gender: genderEnum.optional(),
      avatar: z.string().nullable().optional(),
      password: z.string().min(6).max(100).optional(),
      currentPassword: z.string().min(1).optional()
    })
    .strict()
};

export const addressSchemas = {
  create: z
    .object({
      fullName: z.string().trim().min(2).max(100),
      phone: z.string().trim().min(7).max(20),
      addressLine1: z.string().trim().min(3).max(255),
      addressLine2: z.string().trim().max(255).nullable().optional(),
      city: z.string().trim().min(2).max(100),
      state: z.string().trim().min(2).max(100),
      pincode: z.string().trim().min(4).max(12),
      country: z.string().trim().min(2).max(100).optional(),
      isDefault: z.boolean().optional()
    })
    .strict(),
  update: z
    .object({
      fullName: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().min(7).max(20).optional(),
      addressLine1: z.string().trim().min(3).max(255).optional(),
      addressLine2: z.string().trim().max(255).nullable().optional(),
      city: z.string().trim().min(2).max(100).optional(),
      state: z.string().trim().min(2).max(100).optional(),
      pincode: z.string().trim().min(4).max(12).optional(),
      country: z.string().trim().min(2).max(100).optional(),
      isDefault: z.boolean().optional()
    })
    .strict()
};

export const categorySchemas = {
  create: z
    .object({
      name: z.string().trim().min(1).max(100),
      description: z.string().trim().nullable().optional(),
      imageUrl: z.string().nullable().optional()
    })
    .strict(),
  update: z
    .object({
      name: z.string().trim().min(1).max(100).optional(),
      description: z.string().trim().nullable().optional(),
      imageUrl: z.string().nullable().optional()
    })
    .strict()
};

export const subCategorySchemas = {
  create: z
    .object({
      name: z.string().trim().min(1).max(100),
      description: z.string().trim().nullable().optional(),
      categoryId: z.coerce.number().int().positive(),
      imageUrl: z.string().nullable().optional()
    })
    .strict(),
  update: z
    .object({
      name: z.string().trim().min(1).max(100).optional(),
      description: z.string().trim().nullable().optional(),
      categoryId: z.coerce.number().int().positive().optional(),
      imageUrl: z.string().nullable().optional()
    })
    .strict()
};

export const brandSchemas = {
  create: z
    .object({
      name: z.string().trim().min(1).max(100),
      description: z.string().trim().nullable().optional(),
      logoUrl: z.string().nullable().optional()
    })
    .strict(),
  update: z
    .object({
      name: z.string().trim().min(1).max(100).optional(),
      description: z.string().trim().nullable().optional(),
      logoUrl: z.string().nullable().optional()
    })
    .strict()
};

export const productSchemas = {
  create: z
    .object({
      name: z.string().trim().min(1).max(200),
      sku: z.string().trim().max(100).nullable().optional(),
      description: z.string().nullable().optional(),
      mrp: z.coerce.number().nonnegative().nullable().optional(),
      price: z.coerce.number().nonnegative(),
      stock: z.coerce.number().int().nonnegative().optional(),
      categoryId: z.coerce.number().int().positive(),
      subCategoryId: z.coerce.number().int().positive().nullable().optional(),
      brandId: z.coerce.number().int().positive().nullable().optional(),
      brandName: z.string().nullable().optional(),
      imageUrl: z.string().nullable().optional(),
      images: z.union([z.array(z.string()), z.string()]).nullable().optional(),
      hasVariants: z.coerce.boolean().optional(),
      variants: z.union([z.array(z.record(z.string(), z.unknown())), z.string()]).nullable().optional(),
      countryOfOrigin: z.string().nullable().optional(),
      warranty: z.string().nullable().optional(),
      specifications: z.union([z.record(z.string(), z.unknown()), z.string()]).nullable().optional()
    })
    .strict(),
  update: z
    .object({
      name: z.string().trim().min(1).max(200).optional(),
      sku: z.string().trim().max(100).nullable().optional(),
      description: z.string().nullable().optional(),
      mrp: z.coerce.number().nonnegative().nullable().optional(),
      price: z.coerce.number().nonnegative().optional(),
      stock: z.coerce.number().int().nonnegative().optional(),
      categoryId: z.coerce.number().int().positive().optional(),
      subCategoryId: z.coerce.number().int().positive().nullable().optional(),
      brandId: z.coerce.number().int().positive().nullable().optional(),
      brandName: z.string().nullable().optional(),
      imageUrl: z.string().nullable().optional(),
      images: z.union([z.array(z.string()), z.string()]).nullable().optional(),
      hasVariants: z.coerce.boolean().optional(),
      countryOfOrigin: z.string().nullable().optional(),
      warranty: z.string().nullable().optional(),
      specifications: z.union([z.record(z.string(), z.unknown()), z.string()]).nullable().optional()
    })
    .strict()
};

export const cartSchemas = {
  addItem: z
    .object({
      productId: z.number().int().positive(),
      variantId: z.number().int().positive().nullable().optional(),
      quantity: z.number().int().positive().optional()
    })
    .strict(),
  updateQuantity: z
    .object({
      quantity: z.number().int().positive()
    })
    .strict()
};

export const wishlistSchemas = {
  toggle: z
    .object({
      productId: z.number().int().positive()
    })
    .strict()
};

export const couponSchemas = {
  create: z
    .object({
      code: z.string().trim().min(2).max(50),
      discountType: z.enum(['PERCENTAGE', 'FIXED']),
      discountValue: z.number().positive(),
      minOrderValue: z.number().nonnegative().optional(),
      maxDiscountAmount: z.number().nonnegative().nullable().optional(),
      usageLimit: z.number().int().positive().optional(),
      expiryDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date'),
      isActive: z.boolean().optional()
    })
    .strict(),
  apply: z
    .object({
      code: z.string().trim().min(1).max(50),
      cartAmount: z.number().nonnegative()
    })
    .strict()
};

export const orderSchemas = {
  create: z
    .object({
      addressId: z.number().int().positive(),
      couponCode: z.string().trim().max(50).nullable().optional()
    })
    .strict(),
  verify: z
    .object({
      razorpay_order_id: z.string().min(1),
      razorpay_payment_id: z.string().min(1),
      razorpay_signature: z.string().nullable().optional()
    })
    .strict(),
  updateStatus: z
    .object({
      orderStatus: z.enum(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
    })
    .strict()
};

export const reviewSchemas = {
  add: z
    .object({
      productId: z.number().int().positive(),
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().max(2000).nullable().optional()
    })
    .strict()
};

export const attributeSchemas = {
  create: z
    .object({
      name: z.string().trim().min(1).max(100),
      values: z
        .array(
          z.union([
            z.string().trim().min(1),
            z.object({ value: z.string().trim().min(1), colorCode: z.string().optional() })
          ])
        )
        .optional()
    })
    .strict(),
  addValue: z
    .object({
      value: z.string().trim().min(1).max(100),
      colorCode: z.string().trim().max(20).nullable().optional()
    })
    .strict()
};

export const lookupSchemas = {
  create: z
    .object({
      group: z.string().trim().min(1).max(100),
      value: z.string().trim().min(1).max(200)
    })
    .strict(),
  update: z
    .object({
      group: z.string().trim().min(1).max(100).optional(),
      value: z.string().trim().min(1).max(200).optional()
    })
    .strict()
};
