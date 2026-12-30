import { Router } from 'express';
import bcrypt from 'bcryptjs';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { requireAdmin, verifyToken } from '../middleware/auth.middleware';
import { upload, type UploadedImageFile } from '../middleware/upload.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { userSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.get('/', verifyToken, requireAdmin, async (_req, res) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      username: true,
      email: true,
      phone: true,
      role: true,
      gender: true,
      avatar: true,
      createdAt: true
    },
    orderBy: { createdAt: 'desc' }
  });
  return res.status(200).json(formatResponse(true, 'Users fetched successfully', users));
});

router.get('/profile', verifyToken, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      username: true,
      email: true,
      phone: true,
      role: true,
      gender: true,
      avatar: true,
      createdAt: true
    }
  });
  if (!user) throw createHttpError(404, 'User profile not found.');
  return res.status(200).json(formatResponse(true, 'User Profile fetched', user));
});

router.put(
  '/:id',
  verifyToken,
  upload.single('avatar'),
  validateBody(userSchemas.update),
  async (req, res) => {
    const id = Number(req.params.id);
    const isAdmin = req.user!.role.toUpperCase() === 'ADMIN';

    if (!isAdmin && req.user!.id !== id) {
      throw createHttpError(403, 'Access Denied! You can only update your own profile.');
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw createHttpError(404, 'User not found!');

    const { username, email, phone, role, gender, avatar, password, currentPassword } = req.body;
    const updateData: Record<string, unknown> = {};

    if (username !== undefined) updateData.username = username;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone;
    if (role !== undefined && isAdmin) updateData.role = String(role).toUpperCase();
    if (gender !== undefined) {
      updateData.gender = gender;
      if (
        avatar === undefined &&
        (!user.avatar || user.avatar.includes('/avatars/') || user.avatar.includes('/uploads/users/'))
      ) {
        updateData.avatar =
          String(gender).toLowerCase() === 'female'
            ? '/uploads/users/female-avatar.avif'
            : '/uploads/users/male-avatar.avif';
      }
    }

    const file = req.file as UploadedImageFile | undefined;
    if (file) {
      updateData.avatar = file.relativeUrl || `/uploads/${file.filename}`;
    } else if (avatar !== undefined) {
      updateData.avatar = avatar;
    }

    if (password) {
      if (!isAdmin) {
        if (!currentPassword) {
          throw createHttpError(400, 'Current password is required to set a new password!');
        }
        if (!user.password || !(await bcrypt.compare(currentPassword, user.password))) {
          throw createHttpError(400, 'Current password is incorrect!');
        }
      }
      updateData.password = await bcrypt.hash(password, 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        username: true,
        email: true,
        phone: true,
        role: true,
        gender: true,
        avatar: true,
        updatedAt: true
      }
    });

    return res.status(200).json(formatResponse(true, 'User details updated successfully!', updated));
  }
);

router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw createHttpError(404, 'User not found!');
  await prisma.user.delete({ where: { id } });
  return res.status(200).json(formatResponse(true, 'User deleted successfully!'));
});

export default router;
