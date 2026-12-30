import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { verifyToken } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { cartSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

const getOrCreateCart = async (userId: number) => {
  let cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        include: {
          product: { include: { category: true } },
          variant: true
        }
      }
    }
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId },
      include: {
        items: {
          include: {
            product: { include: { category: true } },
            variant: true
          }
        }
      }
    });
  }

  return cart;
};

router.get('/', verifyToken, async (req, res) => {
  const cart = await getOrCreateCart(req.user!.id);
  let subtotal = 0;
  let totalItems = 0;

  const items = cart.items.map((item) => {
    const effectivePrice = item.variant ? item.variant.price : item.product.price;
    const effectiveStock = item.variant ? item.variant.stock : item.product.stock;
    const itemTotal = item.quantity * effectivePrice;
    subtotal += itemTotal;
    totalItems += item.quantity;

    return {
      id: item.id,
      productId: item.productId,
      variantId: item.variantId ?? null,
      variantTitle: item.variant?.title ?? null,
      productName: item.product.name,
      productImage: item.variant?.imageUrl || item.product.imageUrl,
      price: effectivePrice,
      mrp: item.variant?.mrp || item.product.mrp || null,
      quantity: item.quantity,
      stockAvailable: effectiveStock,
      itemTotal
    };
  });

  return res
    .status(200)
    .json(formatResponse(true, 'User cart fetched successfully', { cartId: cart.id, totalItems, subtotal, items }));
});

router.post('/', verifyToken, validateBody(cartSchemas.addItem), async (req, res) => {
  const userId = req.user!.id;
  const { productId, variantId = null, quantity = 1 } = req.body;

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw createHttpError(404, 'Product not found!');

  let variant = null;
  if (variantId) {
    variant = await prisma.productVariant.findFirst({ where: { id: variantId, productId } });
    if (!variant) throw createHttpError(404, 'Product variant not found!');
  }

  const availableStock = variant ? variant.stock : product.stock;
  const cart = await getOrCreateCart(userId);
  const existingItem = await prisma.cartItem.findFirst({
    where: { cartId: cart.id, productId, variantId }
  });

  const newQty = existingItem ? existingItem.quantity + quantity : quantity;
  if (newQty > availableStock) {
    throw createHttpError(400, `Stock limit exceeded! Only ${availableStock} units available.`);
  }

  if (existingItem) {
    await prisma.cartItem.update({ where: { id: existingItem.id }, data: { quantity: newQty } });
  } else {
    await prisma.cartItem.create({ data: { cartId: cart.id, productId, variantId, quantity } });
  }

  return res.status(200).json(formatResponse(true, 'Product added to cart!'));
});

router.put('/:itemId', verifyToken, validateBody(cartSchemas.updateQuantity), async (req, res) => {
  const itemId = Number(req.params.itemId);
  const cart = await getOrCreateCart(req.user!.id);
  const cartItem = await prisma.cartItem.findFirst({
    where: { id: itemId, cartId: cart.id },
    include: { product: true, variant: true }
  });
  if (!cartItem) throw createHttpError(404, 'Cart item not found!');

  const availableStock = cartItem.variant ? cartItem.variant.stock : cartItem.product.stock;
  if (req.body.quantity > availableStock) {
    throw createHttpError(400, `Stock limit exceeded! Maximum ${availableStock} units available.`);
  }

  await prisma.cartItem.update({ where: { id: itemId }, data: { quantity: req.body.quantity } });
  return res.status(200).json(formatResponse(true, 'Cart item quantity updated!'));
});

router.delete('/clear', verifyToken, async (req, res) => {
  const cart = await getOrCreateCart(req.user!.id);
  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  return res.status(200).json(formatResponse(true, 'Cart cleared successfully!'));
});

router.delete('/:itemId', verifyToken, async (req, res) => {
  const itemId = Number(req.params.itemId);
  const cart = await getOrCreateCart(req.user!.id);
  const cartItem = await prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
  if (!cartItem) throw createHttpError(404, 'Cart item not found!');
  await prisma.cartItem.delete({ where: { id: itemId } });
  return res.status(200).json(formatResponse(true, 'Item removed from cart!'));
});

export default router;
