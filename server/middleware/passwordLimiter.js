import { rateLimit } from 'express-rate-limit';

export const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => String(req.user.id),
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts. Try again later.' },
});
