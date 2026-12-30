import { Router } from 'express';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { verifyToken } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { addressSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/', verifyToken, async (req, res) => {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user!.id },
    orderBy: { isDefault: 'desc' }
  });
  return res.status(200).json(formatResponse(true, 'User addresses fetched successfully', addresses));
});

router.post('/', verifyToken, validateBody(addressSchemas.create), async (req, res) => {
  const userId = req.user!.id;
  if (req.body.isDefault) {
    await prisma.address.updateMany({ where: { userId }, data: { isDefault: false } });
  }
  const address = await prisma.address.create({
    data: {
      userId,
      fullName: req.body.fullName,
      phone: req.body.phone,
      addressLine1: req.body.addressLine1,
      addressLine2: req.body.addressLine2 ?? null,
      city: req.body.city,
      state: req.body.state,
      pincode: req.body.pincode,
      country: req.body.country || 'India',
      isDefault: Boolean(req.body.isDefault)
    }
  });
  return res.status(201).json(formatResponse(true, 'Address added successfully!', address));
});

router.put('/:id', verifyToken, validateBody(addressSchemas.update), async (req, res) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  const existing = await prisma.address.findFirst({ where: { id, userId } });
  if (!existing) throw createHttpError(404, 'Address not found!');

  if (req.body.isDefault) {
    await prisma.address.updateMany({ where: { userId }, data: { isDefault: false } });
  }

  const updated = await prisma.address.update({
    where: { id },
    data: req.body
  });
  return res.status(200).json(formatResponse(true, 'Address updated successfully!', updated));
});

router.delete('/:id', verifyToken, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.address.findFirst({ where: { id, userId: req.user!.id } });
  if (!existing) throw createHttpError(404, 'Address not found!');
  await prisma.address.delete({ where: { id } });
  return res.status(200).json(formatResponse(true, 'Address deleted successfully!'));
});

export default router;
