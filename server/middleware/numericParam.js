import { ApiError } from '../utils/ApiError.js';

export function numericParam(req, res, next, value, name) {
  if (!/^[1-9]\d{0,9}$/.test(value)) {
    throw new ApiError(404, 'NOT_FOUND', 'Not found');
  }
  req.params[name] = Number(value);
  next();
}
