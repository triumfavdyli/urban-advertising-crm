import { Op, col, fn } from 'sequelize';
import {
  Activity,
  Business,
  Lead,
  Project,
  Task,
  User,
} from '../models/index.js';
import { BUSINESS_STATUSES } from '../models/Business.js';
import { LEAD_STATUSES } from '../models/Lead.js';
import { isOverdue } from './taskService.js';

const LIST_LENGTH = 6;

function scopeFor(user) {
  if (user.role === 'admin') return { records: {}, tasks: {}, activities: {} };
  return {
    records: { assignedEmployeeId: user.id },
    tasks: { assignedUserId: user.id },
    activities: {
      [Op.or]: [{ userId: user.id }, { '$business.assigned_employee_id$': user.id }],
    },
  };
}

async function countByStatus(Model, statuses, where) {
  const rows = await Model.findAll({
    attributes: ['status', [fn('COUNT', col('id')), 'count']],
    where,
    group: ['status'],
    raw: true,
  });
  const counts = Object.fromEntries(rows.map((row) => [row.status, Number(row.count)]));
  return statuses.map((status) => ({ status, count: counts[status] ?? 0 }));
}

const sum = (rows) => rows.reduce((total, row) => total + row.count, 0);

export async function getDashboard(user) {
  const scope = scopeFor(user);
  const now = new Date();
  const openTasks = { ...scope.tasks, status: { [Op.ne]: 'Completed' } };
  const business = { model: Business, as: 'business', attributes: ['id', 'name'] };

  const [
    businessesByStatus,
    leadsByStatus,
    activeProjects,
    pendingTasks,
    overdueTasks,
    activities,
    tasks,
  ] = await Promise.all([
    countByStatus(Business, BUSINESS_STATUSES, scope.records),
    countByStatus(Lead, LEAD_STATUSES, scope.records),
    Project.count({ where: { ...scope.records, status: 'In Progress' } }),
    Task.count({ where: { ...scope.tasks, status: 'Pending' } }),
    Task.count({ where: { ...openTasks, dueDate: { [Op.lt]: now } } }),
    Activity.findAll({
      attributes: ['id', 'type', 'title', 'description', 'activityDate'],
      where: scope.activities,
      include: [business, { model: User, as: 'user', attributes: ['id', 'fullName'] }],
      order: [
        ['activityDate', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: LIST_LENGTH,
    }),
    Task.findAll({
      attributes: ['id', 'title', 'dueDate', 'priority', 'status'],
      where: openTasks,
      include: [business, { model: User, as: 'assignedUser', attributes: ['id', 'fullName'] }],
      order: [
        ['dueDate', 'ASC'],
        ['id', 'ASC'],
      ],
      limit: LIST_LENGTH,
    }),
  ]);

  return {
    scope: user.role === 'admin' ? 'all' : 'assigned',
    totals: {
      businesses: sum(businessesByStatus),
      activeClients: businessesByStatus.find((row) => row.status === 'Active Client').count,
      leads: sum(leadsByStatus),
      activeProjects,
      pendingTasks,
      overdueTasks,
    },
    businessesByStatus,
    leadsByStatus,
    recentActivities: activities,
    openTasks: tasks.map((task) => ({ ...task.toJSON(), overdue: isOverdue(task) })),
  };
}
