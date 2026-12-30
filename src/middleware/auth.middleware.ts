import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { fromNodeHeaders } from 'better-auth/node';
import { env } from '../config/env';
import { auth } from '../lib/auth';
import { formatResponse } from '../utils/response';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const verifyToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void | Response> => {
  const authHeader = req.headers.authorization;

  // 1. Try JWT Bearer Token
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as AuthUser;
      req.user = decoded;
      return next();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invalid token';
      return res
        .status(403)
        .json(formatResponse(false, 'Invalid or Expired Token! Please login again.', null, message));
    }
  }

  // 2. Try Better Auth Session Cookie (Google OAuth / Better Auth sessions)
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers)
    });
    if (session?.user) {
      const u = session.user as unknown as Record<string, unknown>;
      req.user = {
        id: Number(u.id),
        username: String(u.username || u.name || u.email || ''),
        email: String(u.email || ''),
        role: String(u.role || 'CUSTOMER')
      };
      return next();
    }
  } catch {
    // Fall through to 401
  }

  return res
    .status(401)
    .json(formatResponse(false, 'Access Denied! No Authorization token or session provided.'));
};

export const requireAdmin = (
  req: Request,
  res: Response,
  next: NextFunction
): void | Response => {
  if (!req.user || req.user.role.toUpperCase() !== 'ADMIN') {
    return res
      .status(403)
      .json(formatResponse(false, 'Access Denied! Admin privileges required.'));
  }
  return next();
};
