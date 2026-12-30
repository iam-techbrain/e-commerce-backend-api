"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.lookupSchemas = exports.attributeSchemas = exports.reviewSchemas = exports.orderSchemas = exports.couponSchemas = exports.wishlistSchemas = exports.cartSchemas = exports.productSchemas = exports.brandSchemas = exports.subCategorySchemas = exports.categorySchemas = exports.addressSchemas = exports.userSchemas = exports.authSchemas = void 0;
const zod_1 = require("zod");
const genderEnum = zod_1.z.enum(['male', 'female', 'MALE', 'FEMALE', 'Male', 'Female']);
exports.authSchemas = {
    register: zod_1.z
        .object({
        username: zod_1.z.string().trim().min(2).max(50),
        email: zod_1.z.string().trim().email(),
        password: zod_1.z.string().min(6).max(100),
        phone: zod_1.z.string().trim().min(7).max(20),
        gender: genderEnum
    })
        .strict(),
    login: zod_1.z
        .object({
        email: zod_1.z.string().trim().email(),
        password: zod_1.z.string().min(1)
    })
        .strict()
};
exports.userSchemas = {
    update: zod_1.z
        .object({
        username: zod_1.z.string().trim().min(2).max(50).optional(),
        email: zod_1.z.string().trim().email().optional(),
        phone: zod_1.z.string().trim().min(7).max(20).nullable().optional(),
        role: zod_1.z.enum(['ADMIN', 'CUSTOMER', 'USER']).optional(),
        gender: genderEnum.optional(),
        avatar: zod_1.z.string().nullable().optional(),
        password: zod_1.z.string().min(6).max(100).optional(),
        currentPassword: zod_1.z.string().min(1).optional()
    })
        .strict()
};
exports.addressSchemas = {
    create: zod_1.z
        .object({
        fullName: zod_1.z.string().trim().min(2).max(100),
        phone: zod_1.z.string().trim().min(7).max(20),
        addressLine1: zod_1.z.string().trim().min(3).max(255),
        addressLine2: zod_1.z.string().trim().max(255).nullable().optional(),
        city: zod_1.z.string().trim().min(2).max(100),
        state: zod_1.z.string().trim().min(2).max(100),
        pincode: zod_1.z.string().trim().min(4).max(12),
        country: zod_1.z.string().trim().min(2).max(100).optional(),
        isDefault: zod_1.z.boolean().optional()
    })
        .strict(),
    update: zod_1.z
        .object({
        fullName: zod_1.z.string().trim().min(2).max(100).optional(),
        phone: zod_1.z.string().trim().min(7).max(20).optional(),
        addressLine1: zod_1.z.string().trim().min(3).max(255).optional(),
        addressLine2: zod_1.z.string().trim().max(255).nullable().optional(),
        city: zod_1.z.string().trim().min(2).max(100).optional(),
        state: zod_1.z.string().trim().min(2).max(100).optional(),
        pincode: zod_1.z.string().trim().min(4).max(12).optional(),
        country: zod_1.z.string().trim().min(2).max(100).optional(),
        isDefault: zod_1.z.boolean().optional()
    })
        .strict()
};
exports.categorySchemas = {
    create: zod_1.z
        .object({
        name: zod_1.z.string().trim().min(1).max(100),
        description: zod_1.z.string().trim().nullable().optional(),
        imageUrl: zod_1.z.string().nullable().optional()
    })
        .strict(),
    update: zod_1.z
        .object({
        name: zod_1.z.string().trim().min(1).max(100).optional(),
        description: zod_1.z.string().trim().nullable().optional(),
        imageUrl: zod_1.z.string().nullable().optional()
    })
        .strict()
};
exports.subCategorySchemas = {
    create: zod_1.z
        .object({
        name: zod_1.z.string().trim().min(1).max(100),
        description: zod_1.z.string().trim().nullable().optional(),
        categoryId: zod_1.z.coerce.number().int().positive(),
        imageUrl: zod_1.z.string().nullable().optional()
    })
        .strict(),
    update: zod_1.z
        .object({
        name: zod_1.z.string().trim().min(1).max(100).optional(),
        description: zod_1.z.string().trim().nullable().optional(),
        categoryId: zod_1.z.coerce.number().int().positive().optional(),
        imageUrl: zod_1.z.string().nullable().optional()
    })
        .strict()
};
exports.brandSchemas = {
    create: zod_1.z
        .object({
        name: zod_1.z.string().trim().min(1).max(100),
        description: zod_1.z.string().trim().nullable().optional(),
        logoUrl: zod_1.z.string().nullable().optional()
    })
        .strict(),
    update: zod_1.z
        .object({
        name: zod_1.z.string().trim().min(1).max(100).optional(),
        description: zod_1.z.string().trim().nullable().optional(),
        logoUrl: zod_1.z.string().nullable().optional()
    })
        .strict()
};
exports.productSchemas = {
    create: zod_1.z
        .object({
        name: zod_1.z.string().trim().min(1).max(200),
        sku: zod_1.z.string().trim().max(100).nullable().optional(),
        description: zod_1.z.string().nullable().optional(),
        mrp: zod_1.z.coerce.number().nonnegative().nullable().optional(),
        price: zod_1.z.coerce.number().nonnegative(),
        stock: zod_1.z.coerce.number().int().nonnegative().optional(),
        categoryId: zod_1.z.coerce.number().int().positive(),
        subCategoryId: zod_1.z.coerce.number().int().positive().nullable().optional(),
        brandId: zod_1.z.coerce.number().int().positive().nullable().optional(),
        brandName: zod_1.z.string().nullable().optional(),
        imageUrl: zod_1.z.string().nullable().optional(),
        images: zod_1.z.union([zod_1.z.array(zod_1.z.string()), zod_1.z.string()]).nullable().optional(),
        hasVariants: zod_1.z.coerce.boolean().optional(),
        variants: zod_1.z.union([zod_1.z.array(zod_1.z.record(zod_1.z.string(), zod_1.z.unknown())), zod_1.z.string()]).nullable().optional(),
        countryOfOrigin: zod_1.z.string().nullable().optional(),
        warranty: zod_1.z.string().nullable().optional(),
        specifications: zod_1.z.union([zod_1.z.record(zod_1.z.string(), zod_1.z.unknown()), zod_1.z.string()]).nullable().optional()
    })
        .strict(),
    update: zod_1.z
        .object({
        name: zod_1.z.string().trim().min(1).max(200).optional(),
        sku: zod_1.z.string().trim().max(100).nullable().optional(),
        description: zod_1.z.string().nullable().optional(),
        mrp: zod_1.z.coerce.number().nonnegative().nullable().optional(),
        price: zod_1.z.coerce.number().nonnegative().optional(),
        stock: zod_1.z.coerce.number().int().nonnegative().optional(),
        categoryId: zod_1.z.coerce.number().int().positive().optional(),
        subCategoryId: zod_1.z.coerce.number().int().positive().nullable().optional(),
        brandId: zod_1.z.coerce.number().int().positive().nullable().optional(),
        brandName: zod_1.z.string().nullable().optional(),
        imageUrl: zod_1.z.string().nullable().optional(),
        images: zod_1.z.union([zod_1.z.array(zod_1.z.string()), zod_1.z.string()]).nullable().optional(),
        hasVariants: zod_1.z.coerce.boolean().optional(),
        countryOfOrigin: zod_1.z.string().nullable().optional(),
        warranty: zod_1.z.string().nullable().optional(),
        specifications: zod_1.z.union([zod_1.z.record(zod_1.z.string(), zod_1.z.unknown()), zod_1.z.string()]).nullable().optional()
    })
        .strict()
};
exports.cartSchemas = {
    addItem: zod_1.z
        .object({
        productId: zod_1.z.number().int().positive(),
        variantId: zod_1.z.number().int().positive().nullable().optional(),
        quantity: zod_1.z.number().int().positive().optional()
    })
        .strict(),
    updateQuantity: zod_1.z
        .object({
        quantity: zod_1.z.number().int().positive()
    })
        .strict()
};
exports.wishlistSchemas = {
    toggle: zod_1.z
        .object({
        productId: zod_1.z.number().int().positive()
    })
        .strict()
};
exports.couponSchemas = {
    create: zod_1.z
        .object({
        code: zod_1.z.string().trim().min(2).max(50),
        discountType: zod_1.z.enum(['PERCENTAGE', 'FIXED']),
        discountValue: zod_1.z.number().positive(),
        minOrderValue: zod_1.z.number().nonnegative().optional(),
        maxDiscountAmount: zod_1.z.number().nonnegative().nullable().optional(),
        usageLimit: zod_1.z.number().int().positive().optional(),
        expiryDate: zod_1.z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date'),
        isActive: zod_1.z.boolean().optional()
    })
        .strict(),
    apply: zod_1.z
        .object({
        code: zod_1.z.string().trim().min(1).max(50),
        cartAmount: zod_1.z.number().nonnegative()
    })
        .strict()
};
exports.orderSchemas = {
    create: zod_1.z
        .object({
        addressId: zod_1.z.number().int().positive(),
        couponCode: zod_1.z.string().trim().max(50).nullable().optional()
    })
        .strict(),
    verify: zod_1.z
        .object({
        razorpay_order_id: zod_1.z.string().min(1),
        razorpay_payment_id: zod_1.z.string().min(1),
        razorpay_signature: zod_1.z.string().nullable().optional()
    })
        .strict(),
    updateStatus: zod_1.z
        .object({
        orderStatus: zod_1.z.enum(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
    })
        .strict()
};
exports.reviewSchemas = {
    add: zod_1.z
        .object({
        productId: zod_1.z.number().int().positive(),
        rating: zod_1.z.number().int().min(1).max(5),
        comment: zod_1.z.string().trim().max(2000).nullable().optional()
    })
        .strict()
};
exports.attributeSchemas = {
    create: zod_1.z
        .object({
        name: zod_1.z.string().trim().min(1).max(100),
        values: zod_1.z
            .array(zod_1.z.union([
            zod_1.z.string().trim().min(1),
            zod_1.z.object({ value: zod_1.z.string().trim().min(1), colorCode: zod_1.z.string().optional() })
        ]))
            .optional()
    })
        .strict(),
    addValue: zod_1.z
        .object({
        value: zod_1.z.string().trim().min(1).max(100),
        colorCode: zod_1.z.string().trim().max(20).nullable().optional()
    })
        .strict()
};
exports.lookupSchemas = {
    create: zod_1.z
        .object({
        group: zod_1.z.string().trim().min(1).max(100),
        value: zod_1.z.string().trim().min(1).max(200)
    })
        .strict(),
    update: zod_1.z
        .object({
        group: zod_1.z.string().trim().min(1).max(100).optional(),
        value: zod_1.z.string().trim().min(1).max(200).optional()
    })
        .strict()
};
//# sourceMappingURL=schemas.js.map