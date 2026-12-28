import { UniqueConstraintError } from 'sequelize';
import { ApiError } from '../utils/ApiError.js';
import { describeError, isConnectionError } from '../utils/databaseStatus.js';

export function notFound(req, res) {
  res.status(404).json({ message: 'Route not found' });
}

// Express identifies error handlers by their four arguments.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof UniqueConstraintError) {
    const toCamelCase = (name) => name.replace(/_(\w)/g, (match, letter) => letter.toUpperCase());
    const fields = Object.fromEntries(
      Object.keys(err.fields).map((field) => [toCamelCase(field), ['Already in use']])
    );
    err = new ApiError(409, 'ALREADY_EXISTS', 'This value is already in use', fields);
  }

  if (isConnectionError(err)) {
    console.error(`Database unavailable: ${describeError(err)}`);
    err = new ApiError(503, 'DATABASE_UNAVAILABLE', 'The service is temporarily unavailable');
  }

  const status = err.status || 500;
  if (status >= 500 && !(err instanceof ApiError)) {
    console.error(err);
    return res.status(status).json({ message: 'Internal server error' });
  }
  const { code, fields, details } = err instanceof ApiError ? err : {};
  res.status(status).json({ message: err.message, code, fields, details });
}
