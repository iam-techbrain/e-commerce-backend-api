"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteUploadedFile = exports.formatResponse = void 0;
const fs_1 = __importDefault(require("fs"));
const formatResponse = (success, message, data = null, error = null, pagination = null) => ({
    success,
    message,
    ...(data !== null && { data }),
    ...(error !== null && { error }),
    ...(pagination !== null && { pagination })
});
exports.formatResponse = formatResponse;
const deleteUploadedFile = (file) => {
    if (!file || !file.path)
        return;
    fs_1.default.unlink(file.path, () => {
        // Ignore cleanup errors
    });
};
exports.deleteUploadedFile = deleteUploadedFile;
//# sourceMappingURL=response.js.map