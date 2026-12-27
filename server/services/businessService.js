import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import {
  Activity,
  AuditLog,
  Business,
  ClientProfile,
  Contact,
  Document,
  Grant,
  GrantApplication,
  Lead,
  Partner,
  Project,
  Referral,
  ServiceRequest,
  Task,
  User,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { containsText, paginate } from '../utils/query.js';
import { isOverdue } from './taskService.js';

const RELATED_LIMIT = 5;
const person = { attributes: ['id', 'fullName'] };
const assignedEmployee = { model: User, as: 'assignedEmployee', ...person };

// Employees only ever reach businesses assigned to them. Every query below uses this.
const accessibleTo = (user) => (user.role === 'admin' ? {} : { assignedEmployeeId: user.id });

async function findBusiness(id, user, options) {
  const business = await Business.findOne({ where: { id, ...accessibleTo(user) }, ...options });
  if (!business) throw new ApiError(404, 'BUSINESS_NOT_FOUND', 'Business not found');
  return business;
}

const lockForUpdate = (transaction) => ({ transaction, lock: transaction.LOCK.UPDATE });

const audit = (actor, business, action, description, transaction) =>
  AuditLog.create(
    { userId: actor.id, action, entityType: 'business', entityId: business.id, description },
    { transaction }
  );

async function checkAssignee(id) {
  if (id && !(await User.count({ where: { id, role: 'employee', isActive: true } }))) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid input', {
      assignedEmployeeId: ['Must be an active employee'],
    });
  }
}

export async function listBusinesses({ search, page, ...filters }, user) {
  const where = { ...filters, ...accessibleTo(user) };
  if (search) {
    where[Op.or] = [{ name: containsText(search) }, { registrationNumber: containsText(search) }];
  }
  return paginate(Business, page, {
    where,
    attributes: ['id', 'name', 'registrationNumber', 'sector', 'municipality', 'status', 'source'],
    include: [assignedEmployee],
    order: [
      ['name', 'ASC'],
      ['id', 'ASC'],
    ],
  });
}

export async function getOptions(user) {
  const distinct = async (column) => {
    const rows = await Business.findAll({
      attributes: [column],
      where: accessibleTo(user),
      group: [column],
      order: [column],
      raw: true,
    });
    return rows.map((row) => row[column]);
  };
  const [sectors, municipalities, employees] = await Promise.all([
    distinct('sector'),
    distinct('municipality'),
    user.role === 'admin'
      ? User.findAll({ where: { role: 'employee', isActive: true }, order: ['fullName'], ...person })
      : [],
  ]);
  return { sectors, municipalities, employees };
}

export async function getBusiness(id, user) {
  const latest = (model, as, order, include = []) => ({
    model,
    as,
    include,
    separate: true,
    limit: RELATED_LIMIT,
    order: [order, ['id', 'DESC']],
  });
  const business = await findBusiness(id, user, {
    include: [
      assignedEmployee,
      { model: Lead, as: 'lead' },
      { model: Contact, as: 'contacts', separate: true, order: ['fullName', 'id'] },
      {
        model: ClientProfile,
        as: 'clientProfiles',
        include: { model: User, as: 'user', attributes: ['id', 'fullName', 'email', 'isActive'] },
      },
      latest(Activity, 'activities', ['activityDate', 'DESC'], { model: User, as: 'user', ...person }),
      latest(Task, 'tasks', ['dueDate', 'DESC'], { model: User, as: 'assignedUser', ...person }),
      latest(Project, 'projects', ['createdAt', 'DESC']),
      latest(GrantApplication, 'grantApplications', ['createdAt', 'DESC'], {
        model: Grant,
        as: 'grant',
        attributes: ['id', 'title'],
      }),
      latest(Referral, 'referrals', ['referralDate', 'DESC'], {
        model: Partner,
        as: 'partner',
        attributes: ['id', 'referralCode'],
        include: [{ model: User, as: 'user', ...person }],
      }),
    ],
  });
  const result = business.toJSON();
  result.tasks = result.tasks.map((task) => ({
    ...task,
    overdue: isOverdue(task),
  }));
  return result;
}

export async function createBusiness(data, actor) {
  const assignedEmployeeId = actor.role === 'admin' ? data.assignedEmployeeId : actor.id;
  await checkAssignee(assignedEmployeeId);
  return sequelize.transaction(async (transaction) => {
    const business = await Business.create({ ...data, assignedEmployeeId }, { transaction });
    await audit(actor, business, 'business_created', `Created with status ${business.status}`, transaction);
    return business;
  });
}

export async function updateBusiness(id, { assignedEmployeeId, ...data }, actor) {
  return sequelize.transaction(async (transaction) => {
    const business = await findBusiness(id, actor, lockForUpdate(transaction));
    const oldStatus = business.status;
    const changes = { ...data };

    if (actor.role === 'admin' && assignedEmployeeId !== business.assignedEmployeeId) {
      await checkAssignee(assignedEmployeeId);
      changes.assignedEmployeeId = assignedEmployeeId;
      if (assignedEmployeeId) {
        await Lead.update({ assignedEmployeeId }, { where: { businessId: id }, transaction });
      }
    }
    await business.update(changes, { transaction });

    const description =
      business.status === oldStatus ? 'Updated' : `Status: ${oldStatus} -> ${business.status}`;
    const action = business.status === oldStatus ? 'business_updated' : 'business_status_changed';
    await audit(actor, business, action, description, transaction);
    return business;
  });
}

// Only a business without history can be deleted (its contacts go with it).
// Otherwise its history would be lost; such a business is set to Inactive instead.
export async function deleteBusiness(id, actor) {
  await sequelize.transaction(async (transaction) => {
    const business = await findBusiness(id, actor, lockForUpdate(transaction));
    const history = [
      Lead,
      Activity,
      Task,
      Project,
      GrantApplication,
      Document,
      ServiceRequest,
      ClientProfile,
      Referral,
    ];
    for (const Model of history) {
      if (await Model.count({ where: { businessId: id }, transaction })) {
        throw new ApiError(409, 'BUSINESS_HAS_RECORDS', 'The business has related records');
      }
    }
    await Contact.destroy({ where: { businessId: id }, transaction });
    await business.destroy({ transaction });
    await audit(actor, business, 'business_deleted', `Deleted ${business.name}`, transaction);
  });
}

async function findContact(businessId, contactId, user) {
  await findBusiness(businessId, user);
  const contact = await Contact.findOne({ where: { id: contactId, businessId } });
  if (!contact) throw new ApiError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
  return contact;
}

export async function createContact(businessId, data, user) {
  await findBusiness(businessId, user);
  return Contact.create({ ...data, businessId });
}

export async function updateContact(businessId, contactId, data, user) {
  return (await findContact(businessId, contactId, user)).update(data);
}

export async function deleteContact(businessId, contactId, user) {
  await (await findContact(businessId, contactId, user)).destroy();
}
