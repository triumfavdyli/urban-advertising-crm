import { UniqueConstraintError } from 'sequelize';
import { sequelize } from '../config/database.js';
import { AuditLog, Business, User } from '../models/index.js';
import { businessSchema } from '../utils/schemas.js';

const plain = (number) =>
  number.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trimEnd();

async function checkRows(rows, transaction) {
  const existing = await Business.findAll({
    attributes: ['registrationNumber'],
    transaction,
    raw: true,
  });
  const taken = new Set(
    existing.filter((row) => row.registrationNumber).map((row) => plain(row.registrationNumber))
  );
  const employees = await User.findAll({
    attributes: ['id'],
    where: { role: 'employee', isActive: true },
    transaction,
    raw: true,
  });
  const assignable = new Set([null, ...employees.map(({ id }) => id)]);
  return rows.map((row) => {
    const { data, error } = businessSchema.safeParse(row);
    if (error) {
      return { result: 'invalid', fields: [...new Set(error.issues.map(({ path }) => path[0]))] };
    }
    if (!assignable.has(data.assignedEmployeeId)) {
      return { result: 'invalid', fields: ['assignedEmployeeId'] };
    }
    if (!data.registrationNumber) return { result: 'ready', data };
    const number = plain(data.registrationNumber);
    if (taken.has(number)) return { result: 'duplicate' };
    taken.add(number);
    return { result: 'ready', data };
  });
}

const present = (checked) => ({
  rows: checked.map(({ result, fields }) => ({ result, ...(fields && { fields }) })),
});

const prepare = ({ rows }, actor) =>
  actor.role === 'admin' ? rows : rows.map((row) => ({ ...row, assignedEmployeeId: actor.id }));

export async function previewImport(data, actor) {
  return present(await checkRows(prepare(data, actor)));
}

export async function importBusinesses(data, actor) {
  return sequelize.transaction(async (transaction) => {
    const checked = await checkRows(prepare(data, actor), transaction);
    const log = [];
    for (const row of checked) {
      if (row.result !== 'ready') continue;
      try {
        const business = await Business.create(row.data, { transaction });
        row.result = 'imported';
        log.push({
          userId: actor.id,
          action: 'business_created',
          entityType: 'business',
          entityId: business.id,
          description: `Imported with status ${business.status}`,
        });
      } catch (error) {
        if (!(error instanceof UniqueConstraintError)) throw error;
        row.result = 'duplicate';
      }
    }
    await AuditLog.bulkCreate(log, { transaction });
    return present(checked);
  });
}
