// What clients see of their own business. "user" always carries the businessId
// from their profile (see requireClientBusiness), never one sent by the browser.
// Fields are listed one by one: notes, activities and assignments stay in the CRM.
import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import {
  Business,
  Contact,
  Document,
  Grant,
  GrantApplication,
  Project,
  ServiceRequest,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { isPast, today } from '../utils/dates.js';
import { containsText, paginate } from '../utils/query.js';
import { countUnread, listNotifications } from './notificationService.js';
import { audit } from './recordAccess.js';
import { getUpdates, namesOf } from './updateService.js';

const LIST_LENGTH = 5;

const BUSINESS_FIELDS = [
  'id',
  'name',
  'registrationNumber',
  'sector',
  'municipality',
  'address',
  'phone',
  'email',
  'businessSize',
  'status',
];
const PROJECT_FIELDS = [
  'id',
  'name',
  'description',
  'status',
  'progress',
  'startDate',
  'deadline',
  'createdAt',
];
const APPLICATION_FIELDS = ['id', 'status', 'submissionDate', 'clientNote', 'createdAt'];
const ANSWER_FIELDS = [
  'contactName',
  'contactEmail',
  'contactPhone',
  'reason',
  'projectDescription',
  'requestedAmount',
];

const grantInclude = (...extra) => ({
  model: Grant,
  as: 'grant',
  attributes: ['id', 'title', 'institution', 'deadline', 'status', ...extra],
});

const presentProject = (project) => ({
  ...project.toJSON(),
  overdue: project.status !== 'Completed' && isPast(project.deadline),
});
function presentApplication(application) {
  const result = application.toJSON();
  result.grant.expired = isPast(result.grant.deadline);
  return result;
}

const notFound = () => new ApiError(404, 'RECORD_NOT_FOUND', 'Record not found');

export const getBusiness = (user) =>
  Business.findByPk(user.businessId, {
    attributes: BUSINESS_FIELDS,
    include: {
      model: Contact,
      as: 'contacts',
      attributes: ['id', 'fullName', 'position', 'phone', 'email'],
    },
    order: [[{ model: Contact, as: 'contacts' }, 'fullName', 'ASC']],
  });

export async function updateBusiness(data, user) {
  await sequelize.transaction(async (transaction) => {
    await Business.update(data, { where: { id: user.businessId }, transaction });
    const description = 'Contact details updated by the client';
    await audit(user, 'business', user.businessId, 'business_updated', description, transaction);
  });
  return getBusiness(user);
}

export async function listProjects({ search, page, ...filters }, user) {
  const where = { ...filters, businessId: user.businessId };
  if (search) where.name = containsText(search);
  const result = await paginate(Project, page, {
    attributes: PROJECT_FIELDS,
    where,
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });
  return { ...result, items: result.items.map(presentProject) };
}

export async function getProject(id, user) {
  const project = await Project.findOne({
    attributes: PROJECT_FIELDS,
    where: { id, businessId: user.businessId },
  });
  if (!project) throw notFound();
  return {
    ...presentProject(project),
    updates: await getUpdates({ project: { [id]: project.name } }, 20),
  };
}

export async function listApplications({ search, page, ...filters }, user) {
  const where = { ...filters, businessId: user.businessId };
  if (search) where['$grant.title$'] = containsText(search);
  const result = await paginate(GrantApplication, page, {
    attributes: APPLICATION_FIELDS,
    where,
    include: [grantInclude()],
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });
  return { ...result, items: result.items.map(presentApplication) };
}

export async function getApplication(id, user) {
  const application = await GrantApplication.findOne({
    attributes: [...APPLICATION_FIELDS, ...ANSWER_FIELDS],
    where: { id, businessId: user.businessId },
    include: [
      grantInclude('description', 'amount', 'eligibilityCriteria', 'eligibleSectors', 'sourceUrl'),
    ],
  });
  if (!application) throw notFound();
  return {
    ...presentApplication(application),
    updates: await getUpdates({ application: { [id]: application.grant.title } }, 20),
  };
}

const GRANT_FIELDS = [
  'id',
  'title',
  'institution',
  'description',
  'amount',
  'minAmount',
  'maxAmount',
  'deadline',
  'eligibleSectors',
  'eligibilityCriteria',
  'sourceUrl',
  'status',
];
const available = () => ({ status: 'Open', deadline: { [Op.gte]: today() } });

export function listAvailableGrants({ search, page }) {
  const where = available();
  if (search) {
    where[Op.or] = [{ title: containsText(search) }, { institution: containsText(search) }];
  }
  return paginate(Grant, page, {
    attributes: GRANT_FIELDS,
    where,
    order: [
      ['deadline', 'ASC'],
      ['id', 'ASC'],
    ],
  });
}

export async function getAvailableGrant(id, user) {
  const grant = await Grant.findOne({ attributes: GRANT_FIELDS, where: { id, ...available() } });
  if (!grant) throw notFound();
  const application = await GrantApplication.findOne({
    attributes: ['id'],
    where: { grantId: id, businessId: user.businessId },
  });
  return { ...grant.toJSON(), applicationId: application?.id ?? null };
}

export async function getDashboard(user) {
  const own = { businessId: user.businessId };

  const [business, projects, applications, requests, documents, unread, notifications] =
    await Promise.all([
      getBusiness(user),
      Project.findAll({ attributes: ['id', 'name', 'status'], where: own }),
      GrantApplication.findAll({
        attributes: APPLICATION_FIELDS,
        where: own,
        include: [grantInclude()],
        order: [['id', 'DESC']],
      }),
      ServiceRequest.findAll({ attributes: ['id', 'subject', 'status'], where: own }),
      Document.findAll({
        attributes: ['id', 'fileName'],
        where: { ...own, visibility: 'Client' },
      }),
      countUnread(user),
      listNotifications({ page: 1 }, user),
    ]);

  return {
    business,
    totals: {
      activeProjects: projects.filter((project) => project.status === 'In Progress').length,
      applications: applications.length,
      pendingRequests: requests.filter(({ status }) => ['New', 'In Progress'].includes(status))
        .length,
      unreadNotifications: unread,
    },
    applications: applications.slice(0, LIST_LENGTH).map(presentApplication),
    notifications: notifications.items.slice(0, LIST_LENGTH),
    updates: await getUpdates(
      {
        project: namesOf(projects, (project) => project.name),
        application: namesOf(applications, (application) => application.grant.title),
        service_request: namesOf(requests, (request) => request.subject),
        document: namesOf(documents, (document) => document.fileName),
      },
      LIST_LENGTH + 1
    ),
  };
}
