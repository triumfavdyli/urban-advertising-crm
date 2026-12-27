import { Op } from 'sequelize';
import { Activity, User } from '../models/index.js';
import { containsText, paginate } from '../utils/query.js';
import {
  accessibleRecords,
  businessInclude,
  checkContact,
  contactInclude,
  findLinkableBusiness,
  findRecord,
  person,
} from './recordAccess.js';

const OWNER = 'userId';

export async function listActivities({ search, page, ...filters }, user) {
  const conditions = [filters, accessibleRecords(user, OWNER)];
  if (search) {
    conditions.push({
      [Op.or]: [
        { title: containsText(search) },
        { description: containsText(search) },
        { '$business.name$': containsText(search) },
      ],
    });
  }
  return paginate(Activity, page, {
    where: { [Op.and]: conditions },
    include: [businessInclude, contactInclude, { model: User, as: 'user', ...person }],
    order: [
      ['activityDate', 'DESC'],
      ['id', 'DESC'],
    ],
  });
}

export async function createActivity(data, actor) {
  await findLinkableBusiness(data.businessId, actor);
  await checkContact(data.contactId, data.businessId);
  return Activity.create({ ...data, userId: actor.id });
}

export async function updateActivity(id, { businessId, ...data }, actor) {
  const activity = await findRecord(Activity, id, actor, OWNER);
  await checkContact(data.contactId, activity.businessId);
  return activity.update(data);
}

export async function deleteActivity(id, actor) {
  await (await findRecord(Activity, id, actor, OWNER)).destroy();
}
