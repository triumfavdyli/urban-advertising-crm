import { Op, col, fn, literal } from 'sequelize';
import {
  Activity,
  Business,
  Commission,
  GrantApplication,
  Lead,
  Partner,
  Project,
  Referral,
  Task,
  User,
} from '../models/index.js';
import { ACTIVITY_TYPES } from '../models/Activity.js';
import { BUSINESS_SOURCES, BUSINESS_STATUSES } from '../models/Business.js';
import { COMMISSION_STATUSES } from '../models/Commission.js';
import { APPLICATION_STATUSES } from '../models/GrantApplication.js';
import { LEAD_STATUSES } from '../models/Lead.js';
import { PROJECT_STATUSES } from '../models/Project.js';
import { REFERRAL_STATUSES } from '../models/Referral.js';
import { TASK_STATUSES } from '../models/Task.js';
import { accessibleRecords } from './recordAccess.js';

function during(column, { from, to }, isDate = false) {
  const start = (day, offset = 0) => {
    const date = new Date(`${day}T00:00:00`);
    date.setDate(date.getDate() + offset);
    return date;
  };
  const conditions = [];
  if (from) conditions.push({ [column]: { [Op.gte]: isDate ? from : start(from) } });
  if (to) conditions.push({ [column]: isDate ? { [Op.lte]: to } : { [Op.lt]: start(to, 1) } });
  return conditions;
}

const joinBusiness = { model: Business, as: 'business', attributes: [] };

async function countBy(Model, column, values, conditions, include = []) {
  const name = `${Model.name}.${column}`;
  const rows = await Model.findAll({
    attributes: [
      [col(name), 'value'],
      [fn('COUNT', col(`${Model.name}.id`)), 'count'],
    ],
    where: { [Op.and]: conditions },
    include,
    group: [col(name)],
    raw: true,
  });
  const counts = Object.fromEntries(rows.map((row) => [row.value, Number(row.count)]));
  return values.map((value) => ({ status: value, count: counts[value] ?? 0 }));
}

const partnerName = {
  model: Partner,
  as: 'partner',
  attributes: ['id'],
  include: [{ model: User, as: 'user', attributes: ['fullName'] }],
};

async function countByPartner(conditions) {
  const rows = await Referral.findAll({
    attributes: [
      'partnerId',
      [fn('COUNT', col('Referral.id')), 'referrals'],
      [fn('SUM', literal("IF(`Referral`.`status` = 'Converted', 1, 0)")), 'converted'],
    ],
    where: { [Op.and]: conditions },
    include: [joinBusiness, partnerName],
    group: ['partnerId'],
    raw: true,
  });
  return rows.map((row) => ({
    partnerId: row.partnerId,
    name: row['partner.user.fullName'],
    referrals: Number(row.referrals),
    converted: Number(row.converted),
  }));
}

async function sumCommissions(conditions) {
  const amount = [fn('SUM', col('amount')), 'amount'];
  const [byStatus, byPartner] = await Promise.all([
    Commission.findAll({
      attributes: ['status', [fn('COUNT', col('id')), 'count'], amount],
      where: { [Op.and]: conditions },
      group: ['status'],
      raw: true,
    }),
    Commission.findAll({
      attributes: ['partnerId', amount],
      where: { [Op.and]: conditions },
      include: [partnerName],
      group: ['partnerId'],
      raw: true,
    }),
  ]);
  const found = Object.fromEntries(byStatus.map((row) => [row.status, row]));
  return {
    byStatus: COMMISSION_STATUSES.map((status) => ({
      status,
      count: Number(found[status]?.count ?? 0),
      amount: found[status]?.amount ?? '0.00',
    })),
    byPartner,
  };
}

function mergePartners(referrals, commissions) {
  const partners = new Map(referrals.map((row) => [row.partnerId, { ...row, commissions: '0.00' }]));
  for (const row of commissions) {
    const name = row['partner.user.fullName'];
    const known = partners.get(row.partnerId) ?? { partnerId: row.partnerId, name, referrals: 0, converted: 0 };
    partners.set(row.partnerId, { ...known, commissions: row.amount });
  }
  return [...partners.values()];
}

export async function getReports(period, user) {
  const isAdmin = user.role === 'admin';
  const own = isAdmin ? {} : { assignedEmployeeId: user.id };
  const created = during('createdAt', period);
  const records = (conditions, ownerField) => [...conditions, accessibleRecords(user, ownerField)];
  const taskScope = records(created, 'assignedUserId');
  const referralScope = records(during('referralDate', period, true));

  const [
    businessesByStatus,
    businessesBySource,
    leads,
    activities,
    tasks,
    overdueTasks,
    applications,
    projects,
    referrals,
    partners,
    commissions,
  ] = await Promise.all([
    countBy(Business, 'status', BUSINESS_STATUSES, [...created, own]),
    countBy(Business, 'source', BUSINESS_SOURCES, [...created, own]),
    countBy(Lead, 'status', LEAD_STATUSES, records(created, 'assignedEmployeeId'), [joinBusiness]),
    countBy(
      Activity,
      'type',
      ACTIVITY_TYPES,
      records(during('activityDate', period), 'userId'),
      [joinBusiness]
    ),
    countBy(Task, 'status', TASK_STATUSES, taskScope, [joinBusiness]),
    Task.count({
      where: {
        [Op.and]: [
          ...taskScope,
          { status: { [Op.ne]: 'Completed' }, dueDate: { [Op.lt]: new Date() } },
        ],
      },
      include: [joinBusiness],
    }),
    countBy(GrantApplication, 'status', APPLICATION_STATUSES, records(created), [joinBusiness]),
    countBy(Project, 'status', PROJECT_STATUSES, records(created, 'assignedEmployeeId'), [
      joinBusiness,
    ]),
    countBy(Referral, 'status', REFERRAL_STATUSES, referralScope, [joinBusiness]),
    countByPartner(referralScope),
    isAdmin ? sumCommissions(created) : null,
  ]);

  const byActivity = (a, b) => b.referrals - a.referrals || a.name.localeCompare(b.name);
  return {
    scope: isAdmin ? 'all' : 'assigned',
    businessesByStatus,
    businessesBySource,
    leads,
    activities,
    tasks,
    overdueTasks,
    applications,
    projects,
    referrals,
    partners: (commissions ? mergePartners(partners, commissions.byPartner) : partners).sort(byActivity),
    commissions: commissions?.byStatus ?? null,
  };
}
