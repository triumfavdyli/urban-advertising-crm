import { Op, literal } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Task, User } from '../models/index.js';
import { containsText, paginate } from '../utils/query.js';
import { about, notifyUser, statusText } from './notificationService.js';
import {
  accessibleRecords,
  businessInclude,
  checkContact,
  checkEmployee,
  contactInclude,
  findLinkableBusiness,
  findRecord,
  person,
} from './recordAccess.js';

const OWNER = 'assignedUserId';

export const isOverdue = (task) => task.status !== 'Completed' && task.dueDate < new Date();

export async function listTasks({ search, page, overdue, dueFrom, dueTo, ...filters }, user) {
  const conditions = [filters, accessibleRecords(user, OWNER)];
  if (search) {
    conditions.push({
      [Op.or]: [{ title: containsText(search) }, { '$business.name$': containsText(search) }],
    });
  }
  if (overdue) {
    conditions.push({ status: { [Op.ne]: 'Completed' }, dueDate: { [Op.lt]: new Date() } });
  }
  if (dueFrom) conditions.push({ dueDate: { [Op.gte]: dueFrom } });
  if (dueTo) conditions.push({ dueDate: { [Op.lt]: dueTo } });

  const result = await paginate(Task, page, {
    where: { [Op.and]: conditions },
    include: [businessInclude, contactInclude, { model: User, as: 'assignedUser', ...person }],
    order: [
      [literal("`Task`.`status` = 'Completed'"), 'ASC'],
      ['dueDate', 'ASC'],
      ['id', 'ASC'],
    ],
  });
  return {
    ...result,
    items: result.items.map((task) => ({ ...task.toJSON(), overdue: isOverdue(task) })),
  };
}

const CHANGES = {
  title: 'titulli',
  description: 'përshkrimi',
  dueDate: 'afati',
  priority: 'prioriteti',
  status: 'statusi',
};

const notifyAssigned = (task, transaction) =>
  notifyUser(
    task.assignedUserId,
    'Detyrë e re',
    `Të është caktuar detyra “${task.title}”.`,
    about('task', task),
    transaction
  );

async function saveTask(task, changes, actor, transaction) {
  const oldStatus = task.status;
  task.set(changes);
  const reassigned = task.changed('assignedUserId');
  const changed = Object.keys(CHANGES).filter((name) => task.changed(name));
  await task.save({ transaction });

  const notify = (userId, text) =>
    notifyUser(
      userId,
      'Detyra u përditësua',
      `Detyra “${task.title}”${text}.`,
      about('task', task),
      transaction
    );
  const statusOnly = `: ${statusText('task', task.status)}`;
  if (task.assignedUserId !== actor.id) {
    if (reassigned) await notifyAssigned(task, transaction);
    else if (changed.join() === 'status') await notify(task.assignedUserId, statusOnly);
    else if (changed.length) {
      const names = changed.map((name) => CHANGES[name]).join(', ');
      await notify(task.assignedUserId, ` u ndryshua: ${names}`);
    }
  }
  const { createdById } = task;
  const finished = task.status === 'Completed' && oldStatus !== 'Completed';
  if (finished && createdById !== actor.id && createdById !== task.assignedUserId) {
    await notify(createdById, statusOnly);
  }
  return task;
}

export async function createTask(data, actor) {
  const assignedUserId = actor.role === 'admin' ? data.assignedUserId : actor.id;
  await checkEmployee(assignedUserId, 'assignedUserId');
  if (data.businessId) await findLinkableBusiness(data.businessId, actor);
  await checkContact(data.contactId, data.businessId);
  return sequelize.transaction(async (transaction) => {
    const values = { ...data, assignedUserId, createdById: actor.id };
    const task = await Task.create(values, { transaction });
    if (assignedUserId !== actor.id) await notifyAssigned(task, transaction);
    return task;
  });
}

export async function updateTask(id, { assignedUserId, ...data }, actor) {
  return sequelize.transaction(async (transaction) => {
    const task = await findRecord(Task, id, actor, OWNER, transaction);
    if (data.businessId && data.businessId !== task.businessId) {
      await findLinkableBusiness(data.businessId, actor);
    }
    await checkContact(data.contactId, data.businessId);
    const changes = { ...data };
    if (actor.role === 'admin' && assignedUserId && assignedUserId !== task.assignedUserId) {
      await checkEmployee(assignedUserId, 'assignedUserId');
      changes.assignedUserId = assignedUserId;
    }
    return saveTask(task, changes, actor, transaction);
  });
}

export async function setTaskStatus(id, { status }, actor) {
  return sequelize.transaction(async (transaction) =>
    saveTask(await findRecord(Task, id, actor, OWNER, transaction), { status }, actor, transaction)
  );
}

export async function deleteTask(id, actor) {
  await (await findRecord(Task, id, actor, OWNER)).destroy();
}
