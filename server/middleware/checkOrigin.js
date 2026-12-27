import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const READ_ONLY = ['GET', 'HEAD', 'OPTIONS'];

// In production the login cookie is also sent from other sites (SameSite=None), and CORS
// alone does not stop their simple POST requests. Browsers always send Origin with those.
export function checkOrigin(req, res, next) {
  const { origin } = req.headers;
  if (origin && origin !== env.clientUrl && !READ_ONLY.includes(req.method)) {
    throw new ApiError(403, 'FORBIDDEN', 'Requests from this site are not allowed');
  }
  next();
}
