import { User } from '../models/index.js';
import * as accounts from '../services/accountService.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyPassword } from '../utils/password.js';
import { endSession, startSession } from '../utils/session.js';

const publicUser = ({ id, fullName, email, role }) => ({ id, fullName, email, role });

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.scope('withPassword').findOne({ where: { email } });

  if (!(await verifyPassword(password, user?.password))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
  }
  if (!user.isActive) {
    throw new ApiError(403, 'ACCOUNT_INACTIVE', 'This account is deactivated');
  }

  startSession(res, user);
  res.json({ user: publicUser(user) });
}

export function logout(req, res) {
  endSession(res);
  res.status(204).end();
}

export function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

export async function changePassword(req, res) {
  await accounts.changeOwnPassword(req.body, req.user);
  startSession(res, req.user);
  res.status(204).end();
}
