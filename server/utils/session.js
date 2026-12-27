import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const SESSION_COOKIE = 'urban_crm_session';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: env.isProduction,
};

export function startSession(res, user) {
  const token = jwt.sign({}, env.jwt.secret, {
    algorithm: 'HS256',
    subject: String(user.id),
    expiresIn: env.jwt.expiresInSeconds,
  });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: env.jwt.expiresInSeconds * 1000 });
}

export function endSession(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

export function readToken(token) {
  try {
    const { sub, iat } = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
    return { userId: Number(sub), issuedAt: new Date(iat * 1000) };
  } catch {
    return null;
  }
}
