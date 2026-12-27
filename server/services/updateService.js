import { Op } from 'sequelize';
import { AuditLog } from '../models/index.js';

const EVENTS = { created: 'created', status_changed: 'status', progress_changed: 'progress' };

export async function getUpdates(records, limit) {
  const rows = await AuditLog.findAll({
    where: {
      [Op.or]: Object.entries(records).map(([entityType, names]) => ({
        entityType,
        entityId: Object.keys(names),
        action: Object.keys(EVENTS).map((event) => `${entityType}_${event}`),
      })),
    },
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
    limit,
  });
  return rows.map(({ id, entityType, entityId, action, description, createdAt }) => {
    const [, from = null, to = null] = description?.match(/^(?:Status|Progress): (.+) -> (.+)$/) ?? [];
    return {
      id,
      entityType,
      entityId,
      name: records[entityType][entityId],
      event: EVENTS[action.slice(entityType.length + 1)],
      from,
      to,
      createdAt,
    };
  });
}

export const namesOf = (rows, nameOf) =>
  Object.fromEntries(rows.map((row) => [row.id, nameOf(row)]));
