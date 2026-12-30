"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isR2Configured = exports.deleteFromR2 = exports.uploadBufferToR2 = void 0;
const client_s3_1 = require("@aws-sdk/client-s3");
const env_1 = require("../config/env");
const isR2Configured = Boolean(env_1.env.R2_ACCOUNT_ID && env_1.env.R2_ACCESS_KEY_ID && env_1.env.R2_SECRET_ACCESS_KEY && env_1.env.R2_BUCKET_NAME);
exports.isR2Configured = isR2Configured;
const r2Client = isR2Configured
    ? new client_s3_1.S3Client({
        region: 'auto',
        endpoint: `https://${env_1.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        credentials: {
            accessKeyId: env_1.env.R2_ACCESS_KEY_ID,
            secretAccessKey: env_1.env.R2_SECRET_ACCESS_KEY
        }
    })
    : null;
const uploadBufferToR2 = async (key, buffer, contentType) => {
    if (!r2Client)
        return null;
    await r2Client.send(new client_s3_1.PutObjectCommand({
        Bucket: env_1.env.R2_BUCKET_NAME,
        Key: key,
        Body: buffer,
        ContentType: contentType
    }));
    const publicBase = env_1.env.R2_PUBLIC_URL
        ? env_1.env.R2_PUBLIC_URL.replace(/\/+$/, '')
        : `https://${env_1.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env_1.env.R2_BUCKET_NAME}`;
    return `${publicBase}/${key}`;
};
exports.uploadBufferToR2 = uploadBufferToR2;
const deleteFromR2 = async (key) => {
    if (!r2Client)
        return;
    await r2Client.send(new client_s3_1.DeleteObjectCommand({
        Bucket: env_1.env.R2_BUCKET_NAME,
        Key: key
    }));
};
exports.deleteFromR2 = deleteFromR2;
//# sourceMappingURL=r2.js.map