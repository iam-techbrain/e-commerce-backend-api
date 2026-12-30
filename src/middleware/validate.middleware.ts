import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { deleteUploadedFile, formatResponse } from '../utils/response';

export const validateBody = (schema: ZodTypeAny) => {
  return (req: Request, res: Response, next: NextFunction): void | Response => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      deleteUploadedFile(req.file);
      const errors = result.error.issues.map((issue) => {
        const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
        return `${path}${issue.message}`;
      });
      return res.status(400).json(formatResponse(false, 'Schema validation failed!', null, errors));
    }

    req.body = result.data;
    return next();
  };
};
