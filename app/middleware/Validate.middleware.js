const { formatResponse, deleteUploadedFile } = require('../helpers/App.helper');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates a single field value against its schema rule.
 * Returns { valid: true, value } or { valid: false, error }.
 */
const validateField = (key, rawValue, rule, isMultipart) => {
  if (rawValue === undefined) {
    if (rule.required) {
      return { valid: false, error: `${key} is required.` };
    }
    return { valid: true, value: undefined };
  }

  if (rawValue === null || (isMultipart && rawValue === 'null')) {
    if (rule.nullable) {
      return { valid: true, value: null };
    }
    return { valid: false, error: `${key} cannot be null.` };
  }

  switch (rule.type) {
    case 'string': {
      if (typeof rawValue !== 'string') {
        return { valid: false, error: `${key} must be a string.` };
      }
      const val = rule.trim !== false ? rawValue.trim() : rawValue;
      if (rule.required && val.length === 0) {
        return { valid: false, error: `${key} cannot be empty.` };
      }
      if (rule.min !== undefined && val.length < rule.min) {
        return { valid: false, error: `${key} must be at least ${rule.min} characters.` };
      }
      if (rule.max !== undefined && val.length > rule.max) {
        return { valid: false, error: `${key} must be at most ${rule.max} characters.` };
      }
      return { valid: true, value: val };
    }

    case 'email': {
      if (typeof rawValue !== 'string') {
        return { valid: false, error: `${key} must be a valid email string.` };
      }
      const val = rawValue.trim().toLowerCase();
      if (!EMAIL_REGEX.test(val)) {
        return { valid: false, error: `${key} must be a valid email address.` };
      }
      return { valid: true, value: val };
    }

    case 'enum': {
      if (typeof rawValue !== 'string') {
        return { valid: false, error: `${key} must be one of: ${rule.values.join(', ')}.` };
      }
      const val = rawValue.trim();
      const match = rule.caseInsensitive
        ? rule.values.find((v) => v.toLowerCase() === val.toLowerCase())
        : rule.values.find((v) => v === val);
      if (!match) {
        return { valid: false, error: `${key} must be one of: ${rule.values.join(', ')}.` };
      }
      return { valid: true, value: match };
    }

    case 'integer':
    case 'number': {
      if (isMultipart && rawValue === '' && !rule.required) {
        return { valid: true, value: rule.nullable ? null : undefined };
      }
      const isStringNum = typeof rawValue === 'string' && rawValue.trim() !== '';
      if (typeof rawValue !== 'number' && !(isMultipart && isStringNum)) {
        return { valid: false, error: `${key} must be a ${rule.type}.` };
      }
      const num = Number(rawValue);
      if (Number.isNaN(num) || !Number.isFinite(num)) {
        return { valid: false, error: `${key} must be a valid ${rule.type}.` };
      }
      if (rule.type === 'integer' && !Number.isInteger(num)) {
        return { valid: false, error: `${key} must be an integer.` };
      }
      if (rule.min !== undefined && num < rule.min) {
        return { valid: false, error: `${key} must be at least ${rule.min}.` };
      }
      if (rule.max !== undefined && num > rule.max) {
        return { valid: false, error: `${key} must be at most ${rule.max}.` };
      }
      return { valid: true, value: num };
    }

    case 'boolean': {
      if (typeof rawValue === 'boolean') {
        return { valid: true, value: rawValue };
      }
      if (isMultipart && (rawValue === 'true' || rawValue === 'false')) {
        return { valid: true, value: rawValue === 'true' };
      }
      return { valid: false, error: `${key} must be a boolean (true/false).` };
    }

    case 'date': {
      if (typeof rawValue !== 'string' && !(rawValue instanceof Date)) {
        return { valid: false, error: `${key} must be a valid ISO date string.` };
      }
      const d = new Date(rawValue);
      if (Number.isNaN(d.getTime())) {
        return { valid: false, error: `${key} must be a valid date.` };
      }
      return { valid: true, value: rawValue };
    }

    case 'array': {
      if (Array.isArray(rawValue)) {
        return { valid: true, value: rawValue };
      }
      if (isMultipart && typeof rawValue === 'string') {
        try {
          const parsed = JSON.parse(rawValue);
          if (Array.isArray(parsed)) return { valid: true, value: parsed };
        } catch (e) {}
      }
      return { valid: false, error: `${key} must be an array.` };
    }

    case 'json_or_object': {
      if (typeof rawValue === 'object' && !Array.isArray(rawValue)) {
        return { valid: true, value: rawValue };
      }
      if (typeof rawValue === 'string') {
        try {
          const parsed = JSON.parse(rawValue);
          if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
            return { valid: true, value: rawValue };
          }
        } catch (e) {}
      }
      return { valid: false, error: `${key} must be a valid JSON object.` };
    }

    case 'json_or_array': {
      if (Array.isArray(rawValue)) {
        return { valid: true, value: rawValue };
      }
      if (typeof rawValue === 'string') {
        try {
          const parsed = JSON.parse(rawValue);
          if (Array.isArray(parsed)) return { valid: true, value: rawValue };
        } catch (e) {}
      }
      return { valid: false, error: `${key} must be a valid JSON array.` };
    }

    default:
      return { valid: true, value: rawValue };
  }
};

/**
 * Strict Express request body validation middleware.
 * Rejects missing required fields, wrong types, and unexpected extra keys.
 */
const validateBody = (schema, options = {}) => {
  const { allowAtLeastOne = false } = options;

  return (req, res, next) => {
    const isMultipart = Boolean(req.is('multipart/form-data') || req.file || req.files);
    const body = req.body;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      deleteUploadedFile(req.file);
      return res.status(400).json(
        formatResponse(false, 'Validation failed: Request body must be a JSON object.')
      );
    }

    const errors = [];
    const allowedKeys = Object.keys(schema);
    const receivedKeys = Object.keys(body);

    // 1. Strict check: reject any unexpected/extra keys not defined in schema
    const extraKeys = receivedKeys.filter((k) => !allowedKeys.includes(k));
    if (extraKeys.length > 0) {
      errors.push(`Unexpected field(s) not allowed in schema: ${extraKeys.join(', ')}`);
    }

    // 2. Validate each defined schema field
    const sanitized = {};
    for (const key of allowedKeys) {
      const result = validateField(key, body[key], schema[key], isMultipart);
      if (!result.valid) {
        errors.push(result.error);
      } else if (result.value !== undefined) {
        sanitized[key] = result.value;
      }
    }

    if (allowAtLeastOne && Object.keys(sanitized).length === 0 && !req.file && !req.files) {
      errors.push('At least one valid field must be provided for update.');
    }

    if (errors.length > 0) {
      deleteUploadedFile(req.file);
      return res.status(400).json(
        formatResponse(false, 'Schema validation failed!', null, errors)
      );
    }

    req.body = sanitized;
    next();
  };
};

module.exports = { validateBody };
