const authSchemas = {
  register: {
    username: { type: 'string', required: true, min: 2, max: 50 },
    email: { type: 'email', required: true },
    password: { type: 'string', required: true, min: 6, max: 100 },
    phone: { type: 'string', required: true, min: 7, max: 20 },
    gender: { type: 'enum', required: true, values: ['male', 'female'], caseInsensitive: true }
  },
  login: {
    email: { type: 'email', required: true },
    password: { type: 'string', required: true, min: 1 }
  }
};

const userSchemas = {
  update: {
    username: { type: 'string', min: 2, max: 50 },
    email: { type: 'email' },
    phone: { type: 'string', min: 7, max: 20, nullable: true },
    role: { type: 'enum', values: ['ADMIN', 'CUSTOMER', 'USER'], caseInsensitive: true },
    gender: { type: 'enum', values: ['male', 'female'], caseInsensitive: true },
    avatar: { type: 'string', nullable: true },
    password: { type: 'string', min: 6, max: 100 },
    currentPassword: { type: 'string', min: 1 }
  }
};

const addressSchemas = {
  create: {
    fullName: { type: 'string', required: true, min: 2, max: 100 },
    phone: { type: 'string', required: true, min: 7, max: 20 },
    addressLine1: { type: 'string', required: true, min: 3, max: 255 },
    addressLine2: { type: 'string', nullable: true, max: 255 },
    city: { type: 'string', required: true, min: 2, max: 100 },
    state: { type: 'string', required: true, min: 2, max: 100 },
    pincode: { type: 'string', required: true, min: 4, max: 12 },
    country: { type: 'string', min: 2, max: 100 },
    isDefault: { type: 'boolean' }
  },
  update: {
    fullName: { type: 'string', min: 2, max: 100 },
    phone: { type: 'string', min: 7, max: 20 },
    addressLine1: { type: 'string', min: 3, max: 255 },
    addressLine2: { type: 'string', nullable: true, max: 255 },
    city: { type: 'string', min: 2, max: 100 },
    state: { type: 'string', min: 2, max: 100 },
    pincode: { type: 'string', min: 4, max: 12 },
    country: { type: 'string', min: 2, max: 100 },
    isDefault: { type: 'boolean' }
  }
};

const categorySchemas = {
  create: {
    name: { type: 'string', required: true, min: 1, max: 100 },
    description: { type: 'string', nullable: true },
    imageUrl: { type: 'string', nullable: true }
  },
  update: {
    name: { type: 'string', min: 1, max: 100 },
    description: { type: 'string', nullable: true },
    imageUrl: { type: 'string', nullable: true }
  }
};

const subCategorySchemas = {
  create: {
    name: { type: 'string', required: true, min: 1, max: 100 },
    description: { type: 'string', nullable: true },
    categoryId: { type: 'integer', required: true, min: 1 },
    imageUrl: { type: 'string', nullable: true }
  },
  update: {
    name: { type: 'string', min: 1, max: 100 },
    description: { type: 'string', nullable: true },
    categoryId: { type: 'integer', min: 1 },
    imageUrl: { type: 'string', nullable: true }
  }
};

const brandSchemas = {
  create: {
    name: { type: 'string', required: true, min: 1, max: 100 },
    description: { type: 'string', nullable: true },
    logoUrl: { type: 'string', nullable: true }
  },
  update: {
    name: { type: 'string', min: 1, max: 100 },
    description: { type: 'string', nullable: true },
    logoUrl: { type: 'string', nullable: true }
  }
};

const productSchemas = {
  create: {
    name: { type: 'string', required: true, min: 1, max: 200 },
    sku: { type: 'string', nullable: true, max: 100 },
    description: { type: 'string', nullable: true },
    mrp: { type: 'number', nullable: true, min: 0 },
    price: { type: 'number', required: true, min: 0 },
    stock: { type: 'integer', min: 0 },
    categoryId: { type: 'integer', required: true, min: 1 },
    subCategoryId: { type: 'integer', nullable: true, min: 1 },
    brandId: { type: 'integer', nullable: true, min: 1 },
    brandName: { type: 'string', nullable: true },
    imageUrl: { type: 'string', nullable: true },
    images: { type: 'json_or_array', nullable: true },
    hasVariants: { type: 'boolean' },
    variants: { type: 'json_or_array', nullable: true },
    countryOfOrigin: { type: 'string', nullable: true },
    warranty: { type: 'string', nullable: true },
    specifications: { type: 'json_or_object', nullable: true },
    downloadImages: { type: 'boolean' }
  },
  update: {
    name: { type: 'string', min: 1, max: 200 },
    sku: { type: 'string', nullable: true, max: 100 },
    description: { type: 'string', nullable: true },
    mrp: { type: 'number', nullable: true, min: 0 },
    price: { type: 'number', min: 0 },
    stock: { type: 'integer', min: 0 },
    categoryId: { type: 'integer', min: 1 },
    subCategoryId: { type: 'integer', nullable: true, min: 1 },
    brandId: { type: 'integer', nullable: true, min: 1 },
    brandName: { type: 'string', nullable: true },
    imageUrl: { type: 'string', nullable: true },
    images: { type: 'json_or_array', nullable: true },
    hasVariants: { type: 'boolean' },
    countryOfOrigin: { type: 'string', nullable: true },
    warranty: { type: 'string', nullable: true },
    specifications: { type: 'json_or_object', nullable: true },
    downloadImages: { type: 'boolean' }
  }
};

const cartSchemas = {
  addItem: {
    productId: { type: 'integer', required: true, min: 1 },
    variantId: { type: 'integer', nullable: true, min: 1 },
    quantity: { type: 'integer', min: 1 }
  },
  updateQuantity: {
    quantity: { type: 'integer', required: true, min: 1 }
  }
};

const wishlistSchemas = {
  toggle: {
    productId: { type: 'integer', required: true, min: 1 }
  }
};

const couponSchemas = {
  create: {
    code: { type: 'string', required: true, min: 2, max: 50 },
    discountType: { type: 'enum', required: true, values: ['PERCENTAGE', 'FIXED'], caseInsensitive: true },
    discountValue: { type: 'number', required: true, min: 0.01 },
    minOrderValue: { type: 'number', min: 0 },
    maxDiscountAmount: { type: 'number', nullable: true, min: 0 },
    usageLimit: { type: 'integer', min: 1 },
    expiryDate: { type: 'date', required: true },
    isActive: { type: 'boolean' }
  },
  apply: {
    code: { type: 'string', required: true, min: 1, max: 50 },
    cartAmount: { type: 'number', required: true, min: 0 }
  }
};

const orderSchemas = {
  create: {
    addressId: { type: 'integer', required: true, min: 1 },
    couponCode: { type: 'string', nullable: true, max: 50 }
  },
  verify: {
    razorpay_order_id: { type: 'string', required: true, min: 1 },
    razorpay_payment_id: { type: 'string', required: true, min: 1 },
    razorpay_signature: { type: 'string', nullable: true }
  },
  updateStatus: {
    orderStatus: { type: 'enum', required: true, values: ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] }
  }
};

const reviewSchemas = {
  add: {
    productId: { type: 'integer', required: true, min: 1 },
    rating: { type: 'integer', required: true, min: 1, max: 5 },
    comment: { type: 'string', nullable: true, max: 2000 }
  }
};

const attributeSchemas = {
  create: {
    name: { type: 'string', required: true, min: 1, max: 100 },
    values: { type: 'array' }
  },
  addValue: {
    value: { type: 'string', required: true, min: 1, max: 100 },
    colorCode: { type: 'string', nullable: true, max: 20 }
  }
};

const lookupSchemas = {
  create: {
    group: { type: 'string', required: true, min: 1, max: 100 },
    value: { type: 'string', required: true, min: 1, max: 200 }
  },
  update: {
    group: { type: 'string', min: 1, max: 100 },
    value: { type: 'string', min: 1, max: 200 }
  }
};

module.exports = {
  authSchemas,
  userSchemas,
  addressSchemas,
  categorySchemas,
  subCategorySchemas,
  brandSchemas,
  productSchemas,
  cartSchemas,
  wishlistSchemas,
  couponSchemas,
  orderSchemas,
  reviewSchemas,
  attributeSchemas,
  lookupSchemas
};
