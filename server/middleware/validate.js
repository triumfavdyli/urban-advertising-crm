import { z } from 'zod';
import { ApiError } from '../utils/ApiError.js';

function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const { fieldErrors } = z.flattenError(result.error);
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid input', fieldErrors);
  }
  return result.data;
}

export const validate = (schema) => (req, res, next) => {
  req.body = parse(schema, req.body);
  next();
};

export const validateQuery = (schema) => (req, res, next) => {
  req.filters = parse(schema, req.query);
  next();
};
