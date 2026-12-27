import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { SESSION_COOKIE, readToken } from '../utils/session.js';

export async function requireAuth(req, res, next) {
  const session = readToken(req.cookies[SESSION_COOKIE]);
  const user = session && (await User.findByPk(session.userId));
  // Changing the password ends the sessions that were started before.
  const outdated = user?.passwordChangedAt && session.issuedAt < user.passwordChangedAt;
  if (!user || !user.isActive || outdated) {
    throw new ApiError(401, 'NOT_AUTHENTICATED', 'Please log in');
  }
  req.user = user;
  next();
}

export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this resource');
    }
    next();
  };
