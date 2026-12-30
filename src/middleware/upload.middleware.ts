import type { NextFunction, Request, RequestHandler, Response } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import sharp from 'sharp';
import { isR2Configured, uploadBufferToR2 } from '../lib/r2';

const baseUploadsDir = path.join(process.cwd(), 'public/uploads');

const ensureDirExists = (dirPath: string): void => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

ensureDirExists(baseUploadsDir);
ensureDirExists(path.join(baseUploadsDir, 'brands'));
ensureDirExists(path.join(baseUploadsDir, 'categories'));
ensureDirExists(path.join(baseUploadsDir, 'products'));

const imageFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|webp|avif|svg/;
  const extName = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimeType = allowedTypes.test(file.mimetype) || file.mimetype.startsWith('image/');

  if (extName && mimeType) {
    cb(null, true);
  } else {
    cb(new Error('Please upload only valid image files (JPG, PNG, WEBP, AVIF, SVG)!'));
  }
};

const internalMulter = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: imageFilter
});

export interface UploadedImageFile extends Express.Multer.File {
  relativeUrl?: string;
}

const resolveSubfolder = (req: Request, explicitFolder?: string): string => {
  if (explicitFolder) return explicitFolder;
  const baseUrl = (req.baseUrl || req.originalUrl || '').toLowerCase();
  if (baseUrl.includes('brand')) return 'brands';
  if (baseUrl.includes('categor')) return 'categories';
  if (baseUrl.includes('product')) return 'products';
  return '';
};

const compressAndStoreFile = async (
  file: UploadedImageFile,
  targetSubfolder = '',
  customBaseName = ''
): Promise<UploadedImageFile> => {
  if (!file || !file.buffer) return file;

  const ext = path.extname(file.originalname).toLowerCase();
  let baseName = customBaseName
    ? customBaseName
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-')
    : path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '');

  if (!baseName) baseName = 'upload';

  const isSvg = file.mimetype === 'image/svg+xml' || ext === '.svg';
  const filename = isSvg
    ? `${file.fieldname || 'img'}-${baseName}-${Date.now()}.svg`
    : `${file.fieldname || 'img'}-${baseName}-${Date.now()}-${Math.round(Math.random() * 1e6)}.webp`;

  const outputBuffer = isSvg
    ? file.buffer
    : await sharp(file.buffer)
        .resize({ width: 1000, height: 1000, fit: sharp.fit.inside, withoutEnlargement: true })
        .webp({ quality: 78, effort: 4 })
        .toBuffer();

  const contentType = isSvg ? 'image/svg+xml' : 'image/webp';
  const key = targetSubfolder ? `${targetSubfolder}/${filename}` : filename;

  if (isR2Configured) {
    const r2Url = await uploadBufferToR2(key, outputBuffer, contentType);
    if (r2Url) {
      file.filename = filename;
      file.relativeUrl = r2Url;
      file.mimetype = contentType;
      file.size = outputBuffer.length;
      return file;
    }
  }

  // Fallback to local disk storage when R2 is not configured
  const targetDir = targetSubfolder ? path.join(baseUploadsDir, targetSubfolder) : baseUploadsDir;
  ensureDirExists(targetDir);
  const outputPath = path.join(targetDir, filename);
  await fs.promises.writeFile(outputPath, outputBuffer);

  file.filename = filename;
  file.path = outputPath;
  file.destination = targetDir;
  file.relativeUrl = targetSubfolder ? `/uploads/${targetSubfolder}/${filename}` : `/uploads/${filename}`;
  file.mimetype = contentType;
  file.size = outputBuffer.length;
  return file;
};

const createCompressMiddleware = (subfolder: string) => {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const folder = resolveSubfolder(req, subfolder);
      const isNamed = folder === 'brands' || folder === 'categories';
      const bodyName = typeof req.body?.name === 'string' ? req.body.name : '';
      const customBaseName = isNamed ? bodyName : '';

      if (req.file) {
        await compressAndStoreFile(req.file as UploadedImageFile, folder, customBaseName);
      }
      if (req.files && Array.isArray(req.files)) {
        for (const f of req.files) {
          await compressAndStoreFile(f as UploadedImageFile, folder, customBaseName);
        }
      }
      next();
    } catch (error) {
      next(error);
    }
  };
};

const composeUpload = (multerMw: RequestHandler, compressMw: RequestHandler): RequestHandler => {
  return (req, res, next) => {
    multerMw(req, res, (err?: unknown) => {
      if (err) return next(err);
      return compressMw(req, res, next);
    });
  };
};

const buildUploadHandlers = (folder = '') => ({
  single: (fieldName: string): RequestHandler =>
    composeUpload(internalMulter.single(fieldName), createCompressMiddleware(folder)),
  array: (fieldName: string, maxCount: number): RequestHandler =>
    composeUpload(internalMulter.array(fieldName, maxCount), createCompressMiddleware(folder))
});

export const upload = {
  ...buildUploadHandlers(),
  brand: buildUploadHandlers('brands'),
  category: buildUploadHandlers('categories'),
  product: buildUploadHandlers('products')
};

export const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/\.(xlsx|xls|csv)$/i.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Please upload only Excel or CSV files (.xlsx, .xls, .csv)!'));
    }
  }
});
