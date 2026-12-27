import { Op, literal } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Project, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { isPast } from '../utils/dates.js';
import { containsText, paginate } from '../utils/query.js';
import { about, notifyClients, statusText } from './notificationService.js';
import {
  accessibleRecords,
  audit,
  businessInclude,
  checkEmployee,
  findOwnBusiness,
  findRecord,
  person,
} from './recordAccess.js';

const OWNER = 'assignedEmployeeId';
const include = [businessInclude, { model: User, as: 'assignedEmployee', ...person }];

const present = (project) => ({
  ...project.toJSON(),
  overdue: project.status !== 'Completed' && isPast(project.deadline),
});

export async function listProjects({ search, page, ...filters }, user) {
  const conditions = [filters, accessibleRecords(user, OWNER)];
  if (search) {
    conditions.push({
      [Op.or]: [{ name: containsText(search) }, { '$business.name$': containsText(search) }],
    });
  }
  const result = await paginate(Project, page, {
    where: { [Op.and]: conditions },
    include,
    order: [
      [literal("`Project`.`status` = 'Completed'"), 'ASC'],
      [literal('`Project`.`deadline` IS NULL'), 'ASC'],
      ['deadline', 'ASC'],
      ['id', 'ASC'],
    ],
  });
  return { ...result, items: result.items.map(present) };
}

export async function getProject(id, user) {
  await findRecord(Project, id, user, OWNER);
  return present(await Project.findByPk(id, { include }));
}

export async function createProject(data, actor) {
  return sequelize.transaction(async (transaction) => {
    const business = await findOwnBusiness(data.businessId, actor, transaction);
    if (business.status !== 'Active Client') {
      throw new ApiError(409, 'BUSINESS_NOT_ACTIVE', 'The business is not an active client', {
        businessId: ['Must be an active client'],
      });
    }
    const assignedEmployeeId =
      actor.role === 'admin' ? (data.assignedEmployeeId ?? business.assignedEmployeeId) : actor.id;
    await checkEmployee(assignedEmployeeId, 'assignedEmployeeId');

    const project = await Project.create({ ...data, assignedEmployeeId }, { transaction });
    const description = `${project.name}: ${project.status}`;
    await audit(actor, 'project', project.id, 'project_created', description, transaction);
    await notifyClients(
      business.id,
      'Projekt i ri',
      `Projekti “${project.name}”: ${statusText('project', project.status)}.`,
      about('project', project),
      transaction
    );
    return project;
  });
}

export async function updateProject(id, { businessId, assignedEmployeeId, ...data }, actor) {
  return sequelize.transaction(async (transaction) => {
    const project = await findRecord(Project, id, actor, OWNER, transaction);
    const { status: oldStatus, progress: oldProgress } = project;
    const changes = { ...data };
    if (
      actor.role === 'admin' &&
      assignedEmployeeId &&
      assignedEmployeeId !== project.assignedEmployeeId
    ) {
      await checkEmployee(assignedEmployeeId, 'assignedEmployeeId');
      changes.assignedEmployeeId = assignedEmployeeId;
    }
    await project.update(changes, { transaction });
    if (project.status !== oldStatus) {
      const description = `Status: ${oldStatus} -> ${project.status}`;
      await audit(actor, 'project', id, 'project_status_changed', description, transaction);
    }
    if (project.progress !== oldProgress) {
      const description = `Progress: ${oldProgress} -> ${project.progress}`;
      await audit(actor, 'project', id, 'project_progress_changed', description, transaction);
    }
    if (project.status !== oldStatus || project.progress !== oldProgress) {
      const state = `${statusText('project', project.status)}, progresi ${project.progress}%`;
      await notifyClients(
        project.businessId,
        'Projekti u përditësua',
        `Projekti “${project.name}”: ${state}.`,
        about('project', project),
        transaction
      );
    }
    return project;
  });
}

export async function deleteProject(id, actor) {
  await sequelize.transaction(async (transaction) => {
    const project = await findRecord(Project, id, actor, OWNER, transaction);
    await project.destroy({ transaction });
    await audit(actor, 'project', id, 'project_deleted', project.name, transaction);
  });
}
