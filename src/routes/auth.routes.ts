import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import createHttpError from 'http-errors';
import { prisma } from '../db/prisma';
import { env } from '../config/env';
import { verifyToken } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { authSchemas } from '../validators/schemas';
import { formatResponse } from '../utils/response';

const router = Router();

router.post('/register', validateBody(authSchemas.register), async (req, res) => {
  const { username, email, password, phone, gender } = req.body;

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] }
  });
  if (existing) {
    throw createHttpError(400, 'Email or username is already registered!');
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const selectedGender = gender.toLowerCase() === 'female' ? 'female' : 'male';
  const assignedAvatar =
    selectedGender === 'female'
      ? '/uploads/users/female-avatar.avif'
      : '/uploads/users/male-avatar.avif';

  const newUser = await prisma.user.create({
    data: {
      username,
      name: username,
      email,
      phone,
      password: hashedPassword,
      role: 'CUSTOMER',
      gender: selectedGender,
      avatar: assignedAvatar
    },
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

  return res.status(201).json(formatResponse(true, 'User registered successfully!', newUser));
});

router.post('/login', validateBody(authSchemas.login), async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.password) {
    throw createHttpError(401, 'Invalid email or password.');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw createHttpError(401, 'Invalid email or password.');
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, email: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  return res.status(200).json(
    formatResponse(true, 'Login successful!', {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        phone: user.phone || null,
        role: user.role,
        gender: user.gender || 'male',
        avatar:
          user.avatar ||
          (user.gender?.toLowerCase() === 'female'
            ? '/uploads/users/female-avatar.avif'
            : '/uploads/users/male-avatar.avif')
      }
    })
  );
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
  if (!user) {
    throw createHttpError(404, 'User profile not found.');
  }
  return res.status(200).json(formatResponse(true, 'User Profile fetched', user));
});

export default router;
