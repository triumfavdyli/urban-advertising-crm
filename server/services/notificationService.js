import { ClientProfile, Notification, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { paginate } from '../utils/query.js';

const STATUSES = {
  project: {
    Planned: 'I planifikuar',
    'In Progress': 'Në progres',
    Completed: 'I përfunduar',
    'On Hold': 'I pezulluar',
  },
  application: {
    Draft: 'Draft',
    'In Progress': 'Në progres',
    Submitted: 'I dorëzuar',
    Approved: 'I aprovuar',
    Rejected: 'I refuzuar',
    Withdrawn: 'I tërhequr',
  },
  request: {
    New: 'E re',
    'In Progress': 'Në progres',
    Resolved: 'E përfunduar',
    Rejected: 'E refuzuar',
  },
  task: {
    Pending: 'Në pritje',
    'In Progress': 'Në progres',
    Completed: 'E përfunduar',
  },
};
export const statusText = (type, status) => `statusi “${STATUSES[type][status]}”`;

export const about = (entityType, { id }) => ({ entityType, entityId: id });

export async function notifyClients(businessId, title, message, record, transaction) {
  const profiles = await ClientProfile.findAll({
    where: { businessId },
    include: { model: User, as: 'user', attributes: ['id'], where: { isActive: true } },
    transaction,
  });
  await Notification.bulkCreate(
    profiles.map(({ userId }) => ({ userId, title, message, ...record })),
    { transaction }
  );
}

export const notifyUser = (userId, title, message, record, transaction) =>
  Notification.create({ userId, title, message, ...record }, { transaction });

export async function notifyStaff(business, title, message, record, transaction) {
  const find = (where) =>
    User.findAll({ attributes: ['id'], where: { ...where, isActive: true }, transaction });
  const responsible = business.assignedEmployeeId
    ? await find({ id: business.assignedEmployeeId, role: 'employee' })
    : [];
  const recipients = responsible.length ? responsible : await find({ role: 'admin' });
  await Notification.bulkCreate(
    recipients.map(({ id }) => ({ userId: id, title, message, ...record })),
    { transaction }
  );
}

export const listNotifications = ({ page, isRead }, user) =>
  paginate(Notification, page, {
    attributes: ['id', 'title', 'message', 'entityType', 'entityId', 'isRead', 'createdAt'],
    where: { userId: user.id, ...(isRead && { isRead: isRead === 'true' }) },
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });

export const countUnread = (user) =>
  Notification.count({ where: { userId: user.id, isRead: false } });

export async function markRead(id, data, user) {
  const notification = await Notification.findOne({ where: { id, userId: user.id } });
  if (!notification) throw new ApiError(404, 'RECORD_NOT_FOUND', 'Record not found');
  return notification.update({ isRead: true });
}

export const markAllRead = (user) =>
  Notification.update({ isRead: true }, { where: { userId: user.id, isRead: false } });
