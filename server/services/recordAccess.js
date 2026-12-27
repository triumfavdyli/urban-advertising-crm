import { Op } from 'sequelize';
import { AuditLog, Business, Contact, Lead, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';

export const person = { attributes: ['id', 'fullName'] };
export const businessInclude = {
  model: Business,
  as: 'business',
  attributes: ['id', 'name', 'status', 'assignedEmployeeId'],
};
export const contactInclude = { model: Contact, as: 'contact', ...person };

export const invalidField = (name, message) =>
  new ApiError(400, 'VALIDATION_ERROR', 'Invalid input', { [name]: [message] });

export function accessibleRecords(user, ownerField) {
  if (user.role === 'admin') return {};
  const ownBusiness = { '$business.assigned_employee_id$': user.id };
  return ownerField ? { [Op.or]: [{ [ownerField]: user.id }, ownBusiness] } : ownBusiness;
}

export const recordsInScope = (user) =>
  user.role === 'client' ? { businessId: user.businessId } : accessibleRecords(user);

export async function findRecord(Model, id, user, ownerField, transaction) {
  const record = await Model.findOne({
    where: { id, ...accessibleRecords(user, ownerField) },
    include: [businessInclude],
    transaction,
    lock: transaction?.LOCK.UPDATE,
  });
  if (!record) throw new ApiError(404, 'RECORD_NOT_FOUND', 'Record not found');
  return record;
}

async function linkableBusinesses(user) {
  if (user.role === 'admin') return {};
  const leads = await Lead.findAll({
    attributes: ['businessId'],
    where: { assignedEmployeeId: user.id },
    raw: true,
  });
  return {
    [Op.or]: [{ assignedEmployeeId: user.id }, { id: leads.map((lead) => lead.businessId) }],
  };
}

async function findBusinessFor(id, condition, transaction) {
  const business = await Business.findOne({
    where: { [Op.and]: [{ id }, condition] },
    transaction,
    lock: transaction?.LOCK.UPDATE,
  });
  if (!business) throw invalidField('businessId', 'Business not found');
  return business;
}

export const findLinkableBusiness = async (id, user, transaction) =>
  findBusinessFor(id, await linkableBusinesses(user), transaction);

export const findOwnBusiness = (id, user, transaction) =>
  findBusinessFor(id, user.role === 'admin' ? {} : { assignedEmployeeId: user.id }, transaction);

export async function checkContact(contactId, businessId) {
  if (contactId && !(await Contact.count({ where: { id: contactId, businessId: businessId ?? 0 } }))) {
    throw invalidField('contactId', 'Must be a contact of the business');
  }
}

export async function checkEmployee(id, fieldName) {
  if (!id || !(await User.count({ where: { id, role: 'employee', isActive: true } }))) {
    throw invalidField(fieldName, 'Must be an active employee');
  }
}

export async function getFormOptions(user) {
  const [businesses, employees] = await Promise.all([
    Business.findAll({
      attributes: ['id', 'name', 'source', 'status', 'assignedEmployeeId'],
      where: await linkableBusinesses(user),
      include: [{ model: Contact, as: 'contacts', ...person }],
      order: ['name', 'id', [{ model: Contact, as: 'contacts' }, 'fullName', 'ASC']],
    }),
    user.role === 'admin'
      ? User.findAll({ where: { role: 'employee', isActive: true }, order: ['fullName'], ...person })
      : [],
  ]);
  return { businesses, employees };
}

export const audit = (actor, entityType, entityId, action, description, transaction) =>
  AuditLog.create(
    { userId: actor.id, action, entityType, entityId, description },
    { transaction }
  );
