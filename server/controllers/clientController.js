import * as accounts from '../services/accountService.js';
import * as client from '../services/clientService.js';
import * as notifications from '../services/notificationService.js';

export async function getBusiness(req, res) {
  res.json({ business: await client.getBusiness(req.user) });
}

export async function updateBusiness(req, res) {
  res.json({ business: await client.updateBusiness(req.body, req.user) });
}

export async function getUnreadCount(req, res) {
  res.json({ unread: await notifications.countUnread(req.user) });
}

export async function markAllRead(req, res) {
  await notifications.markAllRead(req.user);
  res.status(204).end();
}

const profile = ({ id, fullName, email, role, createdAt }) => ({
  id,
  fullName,
  email,
  role,
  createdAt,
});

export function getProfile(req, res) {
  res.json({ user: profile(req.user) });
}

export async function updateProfile(req, res) {
  res.json({ user: profile(await accounts.updateOwnProfile(req.body, req.user)) });
}
