import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Business, ServiceRequest, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { containsText, paginate } from '../utils/query.js';
import { about, notifyClients, notifyStaff, statusText } from './notificationService.js';
import { audit, businessInclude, findRecord, person, recordsInScope } from './recordAccess.js';

const createdBy = { model: User, as: 'createdBy', ...person };
const includeFor = (user) => (user.role === 'client' ? [createdBy] : [businessInclude, createdBy]);

export async function listRequests({ search, page, ...filters }, user) {
  const conditions = [filters, recordsInScope(user)];
  if (search) {
    const fields = user.role === 'client' ? ['subject'] : ['subject', '$business.name$'];
    conditions.push({ [Op.or]: fields.map((field) => ({ [field]: containsText(search) })) });
  }
  return paginate(ServiceRequest, page, {
    where: { [Op.and]: conditions },
    include: includeFor(user),
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });
}

export async function getRequest(id, user) {
  const request = await ServiceRequest.findOne({
    where: { [Op.and]: [{ id }, recordsInScope(user)] },
    include: includeFor(user),
  });
  if (!request) throw new ApiError(404, 'RECORD_NOT_FOUND', 'Record not found');
  return request;
}

export async function createRequest(data, client) {
  return sequelize.transaction(async (transaction) => {
    const request = await ServiceRequest.create(
      { ...data, businessId: client.businessId, createdById: client.id },
      { transaction }
    );
    const description = `Status: ${request.status}`;
    await audit(client, 'service_request', request.id, 'service_request_created', description, transaction);
    const business = await Business.findByPk(client.businessId, { transaction });
    await notifyStaff(
      business,
      'Kërkesë e re nga klienti',
      `Biznesi “${business.name}” dërgoi kërkesën “${request.subject}”.`,
      about('service_request', request),
      transaction
    );
    return request;
  });
}

export async function setRequestStatus(id, { status }, actor) {
  return sequelize.transaction(async (transaction) => {
    const request = await findRecord(ServiceRequest, id, actor, undefined, transaction);
    const oldStatus = request.status;
    if (status === oldStatus) return request;
    await request.update({ status }, { transaction });
    const description = `Status: ${oldStatus} -> ${status}`;
    await audit(actor, 'service_request', id, 'service_request_status_changed', description, transaction);
    await notifyClients(
      request.businessId,
      'Kërkesa u përditësua',
      `Kërkesa “${request.subject}”: ${statusText('request', status)}.`,
      about('service_request', request),
      transaction
    );
    return request;
  });
}
