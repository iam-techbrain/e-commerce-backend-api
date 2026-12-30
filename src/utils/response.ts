import fs from 'fs';

export interface PaginationMeta {
  currentPage: number;
  limit: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: unknown;
  pagination?: PaginationMeta;
}

export const formatResponse = <T = unknown>(
  success: boolean,
  message: string,
  data: T | null = null,
  error: unknown = null,
  pagination: PaginationMeta | null = null
): ApiResponse<T> => ({
  success,
  message,
  ...(data !== null && { data }),
  ...(error !== null && { error }),
  ...(pagination !== null && { pagination })
});

export const deleteUploadedFile = (file?: Express.Multer.File): void => {
  if (!file || !file.path) return;
  fs.unlink(file.path, () => {
    // Ignore cleanup errors
  });
};
