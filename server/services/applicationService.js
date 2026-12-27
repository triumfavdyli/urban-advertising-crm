import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Business, Grant, GrantApplication, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { isPast, today } from '../utils/dates.js';
import { containsText, paginate } from '../utils/query.js';
import { about, notifyClients, notifyStaff, statusText } from './notificationService.js';
import {
  accessibleRecords,
  audit,
  businessInclude,
  findOwnBusiness,
  findRecord,
  invalidField,
  person,
} from './recordAccess.js';

const include = [
  {
    ...businessInclude,
    include: [{ model: User, as: 'assignedEmployee', ...person }],
  },
  { model: Grant, as: 'grant', attributes: ['id', 'title', 'institution', 'deadline', 'status'] },
  { model: User, as: 'submittedBy', ...person },
];

function present(application) {
  const result = application.toJSON();
  result.grant.expired = isPast(result.grant.deadline);
  return result;
}

export async function listApplications({ search, page, ...filters }, user) {
  const conditions = [filters, accessibleRecords(user)];
  if (search) {
    conditions.push({
      [Op.or]: [
        { '$business.name$': containsText(search) },
        { '$grant.title$': containsText(search) },
      ],
    });
  }
  const result = await paginate(GrantApplication, page, {
    where: { [Op.and]: conditions },
    include,
    order: [
      ['updatedAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });
  return { ...result, items: result.items.map(present) };
}

export async function getApplication(id, user) {
  await findRecord(GrantApplication, id, user);
  return present(await GrantApplication.findByPk(id, { include }));
}

function withSubmissionDate(data, current) {
  const date = data.submissionDate === undefined ? current?.submissionDate : data.submissionDate;
  return data.status === 'Submitted' && !date ? { ...data, submissionDate: today() } : data;
}

async function insertApplication(business, data, actor, transaction) {
  const grant = await Grant.findByPk(data.grantId, { transaction });
  if (!grant) throw invalidField('grantId', 'Grant not found');
  if (grant.status !== 'Open') {
    throw new ApiError(409, 'GRANT_NOT_OPEN', 'The grant is not open', {
      grantId: ['Not open'],
    });
  }
  const pair = { businessId: business.id, grantId: grant.id };
  if (await GrantApplication.count({ where: pair, transaction })) {
    throw new ApiError(409, 'APPLICATION_EXISTS', 'This application already exists', {
      grantId: ['Already applied'],
    });
  }
  const application = await GrantApplication.create(
    { ...withSubmissionDate(data), businessId: business.id },
    { transaction }
  );
  const description = `Status: ${application.status}`;
  await audit(actor, 'application', application.id, 'application_created', description, transaction);
  return { application, grant };
}

export async function createApplication(data, actor) {
  return sequelize.transaction(async (transaction) => {
    const business = await findOwnBusiness(data.businessId, actor, transaction);
    const { application, grant } = await insertApplication(business, data, actor, transaction);
    await notifyClients(
      business.id,
      'Aplikim i ri për grant',
      `Granti “${grant.title}”: ${statusText('application', application.status)}.`,
      about('application', application),
      transaction
    );
    return application;
  });
}

function checkRequestedAmount(requested, { minAmount, maxAmount, amount }) {
  const highest = maxAmount ?? amount;
  if (
    (minAmount !== null && requested < Number(minAmount)) ||
    (highest !== null && requested > Number(highest))
  ) {
    throw new ApiError(400, 'AMOUNT_OUT_OF_RANGE', 'The amount is outside the limits of the grant', {
      requestedAmount: ['Outside the limits'],
    });
  }
}

export async function submitApplication(data, client) {
  return sequelize.transaction(async (transaction) => {
    const business = await Business.findByPk(client.businessId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const grant = await Grant.findByPk(data.grantId, { transaction });
    if (grant && isPast(grant.deadline)) {
      throw new ApiError(409, 'GRANT_EXPIRED', 'The deadline of the grant has passed', {
        grantId: ['Expired'],
      });
    }
    if (grant) checkRequestedAmount(data.requestedAmount, grant);
    const values = { ...data, status: 'Submitted', submittedById: client.id };
    const { application, grant: chosen } = await insertApplication(
      business,
      values,
      client,
      transaction
    );
    await notifyStaff(
      business,
      'Aplikim i ri nga klienti',
      `Biznesi “${business.name}” aplikoi për grantin “${chosen.title}”.`,
      about('application', application),
      transaction
    );
    return application;
  });
}

export async function updateApplication(id, { businessId, grantId, ...data }, actor) {
  return sequelize.transaction(async (transaction) => {
    const application = await findRecord(GrantApplication, id, actor, undefined, transaction);
    const { status: oldStatus, clientNote: oldNote } = application;
    await application.update(withSubmissionDate(data, application), { transaction });
    if (application.status !== oldStatus) {
      const description = `Status: ${oldStatus} -> ${application.status}`;
      await audit(actor, 'application', id, 'application_status_changed', description, transaction);
    }
    const newNote = application.clientNote && application.clientNote !== oldNote;
    if (application.status !== oldStatus || newNote) {
      const grant = await Grant.findByPk(application.grantId, { transaction });
      const state = statusText('application', application.status);
      await notifyClients(
        application.businessId,
        'Aplikimi u përditësua',
        `Granti “${grant.title}”: ${state}.${newNote ? ' Ke një shënim të ri.' : ''}`,
        about('application', application),
        transaction
      );
    }
    return application;
  });
}

export async function deleteApplication(id, actor) {
  await sequelize.transaction(async (transaction) => {
    const application = await findRecord(GrantApplication, id, actor, undefined, transaction);
    await application.destroy({ transaction });
    const description = `Business ${application.businessId}, grant ${application.grantId}`;
    await audit(actor, 'application', id, 'application_deleted', description, transaction);
  });
}

export async function getApplicationOptions(user) {
  const [businesses, grants] = await Promise.all([
    Business.findAll({
      attributes: ['id', 'name'],
      where: user.role === 'admin' ? {} : { assignedEmployeeId: user.id },
      order: ['name', 'id'],
    }),
    Grant.findAll({
      attributes: ['id', 'title', 'status', 'deadline'],
      order: ['title', 'id'],
    }),
  ]);
  return {
    businesses,
    grants: grants.map((grant) => ({ ...grant.toJSON(), expired: isPast(grant.deadline) })),
  };
}
