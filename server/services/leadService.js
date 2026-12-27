import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Lead, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { containsText } from '../utils/query.js';
import {
  accessibleRecords,
  audit,
  businessInclude,
  checkContact,
  checkEmployee,
  contactInclude,
  findLinkableBusiness,
  findRecord,
  person,
} from './recordAccess.js';

const OWNER = 'assignedEmployeeId';
const PIPELINE_LIMIT = 300;

export async function listLeads({ search, ...filters }, user) {
  const conditions = [filters, accessibleRecords(user, OWNER)];
  if (search) {
    conditions.push({
      [Op.or]: [{ title: containsText(search) }, { '$business.name$': containsText(search) }],
    });
  }
  const { rows, count } = await Lead.findAndCountAll({
    where: { [Op.and]: conditions },
    include: [businessInclude, contactInclude, { model: User, as: 'assignedEmployee', ...person }],
    order: [
      ['updatedAt', 'DESC'],
      ['id', 'DESC'],
    ],
    limit: PIPELINE_LIMIT,
  });
  return { items: rows, total: count };
}

async function updateBusinessStatus(lead, business, actor, transaction) {
  let status;
  if (lead.status === 'Won') status = 'Active Client';
  else if (lead.status !== 'Lost' && business.status === 'Prospect') status = 'Lead';
  if (!status || status === business.status) return;

  const description = `Status: ${business.status} -> ${status} (lead ${lead.status})`;
  await business.update({ status }, { transaction });
  await audit(actor, 'business', business.id, 'business_status_changed', description, transaction);
}

export async function createLead(data, actor) {
  return sequelize.transaction(async (transaction) => {
    const business = await findLinkableBusiness(data.businessId, actor, transaction);
    if (await Lead.count({ where: { businessId: business.id }, transaction })) {
      throw new ApiError(409, 'LEAD_EXISTS', 'This business already has a lead', {
        businessId: ['Already has a lead'],
      });
    }
    await checkContact(data.contactId, business.id);

    const assignedEmployeeId =
      actor.role === 'admin' ? (data.assignedEmployeeId ?? business.assignedEmployeeId) : actor.id;
    await checkEmployee(assignedEmployeeId, 'assignedEmployeeId');

    const lead = await Lead.create({ ...data, assignedEmployeeId }, { transaction });
    await audit(actor, 'lead', lead.id, 'lead_created', `Status: ${lead.status}`, transaction);
    await updateBusinessStatus(lead, business, actor, transaction);
    return lead;
  });
}

async function changeLead(id, actor, getChanges) {
  return sequelize.transaction(async (transaction) => {
    const lead = await findRecord(Lead, id, actor, OWNER, transaction);
    const oldStatus = lead.status;
    await lead.update(await getChanges(lead), { transaction });

    if (lead.status !== oldStatus) {
      const description = `Status: ${oldStatus} -> ${lead.status}`;
      await audit(actor, 'lead', id, 'lead_status_changed', description, transaction);
      await updateBusinessStatus(lead, lead.business, actor, transaction);
    }
    return lead;
  });
}

export function updateLead(id, { businessId, assignedEmployeeId, ...data }, actor) {
  return changeLead(id, actor, async (lead) => {
    await checkContact(data.contactId, lead.businessId);
    if (actor.role !== 'admin' || !assignedEmployeeId) return data;
    if (assignedEmployeeId !== lead.assignedEmployeeId) {
      await checkEmployee(assignedEmployeeId, 'assignedEmployeeId');
    }
    return { ...data, assignedEmployeeId };
  });
}

export const setLeadStatus = (id, { status }, actor) => changeLead(id, actor, () => ({ status }));

export async function deleteLead(id, actor) {
  await sequelize.transaction(async (transaction) => {
    const lead = await findRecord(Lead, id, actor, OWNER, transaction);
    await lead.destroy({ transaction });
    const description = `${lead.title ?? ''} (business ${lead.businessId})`.trim();
    await audit(actor, 'lead', id, 'lead_deleted', description, transaction);
  });
}
