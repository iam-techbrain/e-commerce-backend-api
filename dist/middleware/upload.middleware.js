"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadExcel = exports.upload = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const multer_1 = __importDefault(require("multer"));
const sharp_1 = __importDefault(require("sharp"));
const r2_1 = require("../lib/r2");
const baseUploadsDir = path_1.default.join(process.cwd(), 'public/uploads');
const ensureDirExists = (dirPath) => {
    if (!fs_1.default.existsSync(dirPath)) {
        fs_1.default.mkdirSync(dirPath, { recursive: true });
    }
};
ensureDirExists(baseUploadsDir);
ensureDirExists(path_1.default.join(baseUploadsDir, 'brands'));
ensureDirExists(path_1.default.join(baseUploadsDir, 'categories'));
ensureDirExists(path_1.default.join(baseUploadsDir, 'products'));
const imageFilter = (_req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp|avif|svg/;
    const extName = allowedTypes.test(path_1.default.extname(file.originalname).toLowerCase());
    const mimeType = allowedTypes.test(file.mimetype) || file.mimetype.startsWith('image/');
    if (extName && mimeType) {
        cb(null, true);
    }
    else {
        cb(new Error('Please upload only valid image files (JPG, PNG, WEBP, AVIF, SVG)!'));
    }
};
const internalMulter = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: imageFilter
});
const resolveSubfolder = (req, explicitFolder) => {
    if (explicitFolder)
        return explicitFolder;
    const baseUrl = (req.baseUrl || req.originalUrl || '').toLowerCase();
    if (baseUrl.includes('brand'))
        return 'brands';
    if (baseUrl.includes('categor'))
        return 'categories';
    if (baseUrl.includes('product'))
        return 'products';
    return '';
};
const compressAndStoreFile = async (file, targetSubfolder = '', customBaseName = '') => {
    if (!file || !file.buffer)
        return file;
    const ext = path_1.default.extname(file.originalname).toLowerCase();
    let baseName = customBaseName
        ? customBaseName
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '-')
            .replace(/-+/g, '-')
        : path_1.default.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!baseName)
        baseName = 'upload';
    const isSvg = file.mimetype === 'image/svg+xml' || ext === '.svg';
    const filename = isSvg
        ? `${file.fieldname || 'img'}-${baseName}-${Date.now()}.svg`
        : `${file.fieldname || 'img'}-${baseName}-${Date.now()}-${Math.round(Math.random() * 1e6)}.webp`;
    const outputBuffer = isSvg
        ? file.buffer
        : await (0, sharp_1.default)(file.buffer)
            .resize({ width: 1000, height: 1000, fit: sharp_1.default.fit.inside, withoutEnlargement: true })
            .webp({ quality: 78, effort: 4 })
            .toBuffer();
    const contentType = isSvg ? 'image/svg+xml' : 'image/webp';
    const key = targetSubfolder ? `${targetSubfolder}/${filename}` : filename;
    if (r2_1.isR2Configured) {
        const r2Url = await (0, r2_1.uploadBufferToR2)(key, outputBuffer, contentType);
        if (r2Url) {
            file.filename = filename;
            file.relativeUrl = r2Url;
            file.mimetype = contentType;
            file.size = outputBuffer.length;
            return file;
        }
    }
    // Fallback to local disk storage when R2 is not configured
    const targetDir = targetSubfolder ? path_1.default.join(baseUploadsDir, targetSubfolder) : baseUploadsDir;
    ensureDirExists(targetDir);
    const outputPath = path_1.default.join(targetDir, filename);
    await fs_1.default.promises.writeFile(outputPath, outputBuffer);
    file.filename = filename;
    file.path = outputPath;
    file.destination = targetDir;
    file.relativeUrl = targetSubfolder ? `/uploads/${targetSubfolder}/${filename}` : `/uploads/${filename}`;
    file.mimetype = contentType;
    file.size = outputBuffer.length;
    return file;
};
const createCompressMiddleware = (subfolder) => {
    return async (req, _res, next) => {
        try {
            const folder = resolveSubfolder(req, subfolder);
            const isNamed = folder === 'brands' || folder === 'categories';
            const bodyName = typeof req.body?.name === 'string' ? req.body.name : '';
            const customBaseName = isNamed ? bodyName : '';
            if (req.file) {
                await compressAndStoreFile(req.file, folder, customBaseName);
            }
            if (req.files && Array.isArray(req.files)) {
                for (const f of req.files) {
                    await compressAndStoreFile(f, folder, customBaseName);
                }
            }
            next();
        }
        catch (error) {
            next(error);
        }
    };
};
const composeUpload = (multerMw, compressMw) => {
    return (req, res, next) => {
        multerMw(req, res, (err) => {
            if (err)
                return next(err);
            return compressMw(req, res, next);
        });
    };
};
const buildUploadHandlers = (folder = '') => ({
    single: (fieldName) => composeUpload(internalMulter.single(fieldName), createCompressMiddleware(folder)),
    array: (fieldName, maxCount) => composeUpload(internalMulter.array(fieldName, maxCount), createCompressMiddleware(folder))
});
exports.upload = {
    ...buildUploadHandlers(),
    brand: buildUploadHandlers('brands'),
    category: buildUploadHandlers('categories'),
    product: buildUploadHandlers('products')
};
exports.uploadExcel = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (/\.(xlsx|xls|csv)$/i.test(file.originalname)) {
            cb(null, true);
        }
        else {
            cb(new Error('Please upload only Excel or CSV files (.xlsx, .xls, .csv)!'));
        }
    }
});
//# sourceMappingURL=upload.middleware.js.map