import { Op, col, fn, literal, where as whereFn } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Grant, GrantApplication } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { isPast, today } from '../utils/dates.js';
import { containsText, paginate } from '../utils/query.js';
import { accessibleRecords, audit, businessInclude } from './recordAccess.js';

const withExpired = (grant) => ({ ...grant.toJSON(), expired: isPast(grant.deadline) });

async function findGrant(id, options) {
  const grant = await Grant.findByPk(id, options);
  if (!grant) throw new ApiError(404, 'RECORD_NOT_FOUND', 'Grant not found');
  return grant;
}

export async function listGrants({ search, sector, page, ...filters }) {
  const conditions = [filters];
  if (search) {
    conditions.push({
      [Op.or]: [{ title: containsText(search) }, { institution: containsText(search) }],
    });
  }
  if (sector) {
    conditions.push({
      [Op.or]: [
        { eligibleSectors: null },
        whereFn(fn('FIND_IN_SET', sector, col('eligible_sectors')), Op.gt, 0),
      ],
    });
  }
  const result = await paginate(Grant, page, {
    where: { [Op.and]: conditions },
    order: [
      [literal("`status` <> 'Open'"), 'ASC'],
      [literal(`\`deadline\` < ${sequelize.escape(today())}`), 'ASC'],
      ['deadline', 'ASC'],
      ['id', 'ASC'],
    ],
  });
  return { ...result, items: result.items.map(withExpired) };
}

export async function getGrantOptions() {
  const grants = await Grant.findAll({ attributes: ['institution', 'eligibleSectors'], raw: true });
  const sorted = (values) => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'sq'));
  return {
    institutions: sorted(grants.map((grant) => grant.institution)),
    sectors: sorted(grants.flatMap((grant) => grant.eligibleSectors?.split(',') ?? [])),
  };
}

export async function getGrant(id, user) {
  const grant = await findGrant(id);
  const applications = await GrantApplication.findAll({
    where: { grantId: id, ...accessibleRecords(user) },
    include: [businessInclude],
    order: [['id', 'DESC']],
  });
  return { ...withExpired(grant), applications };
}

export async function createGrant(data, actor) {
  return sequelize.transaction(async (transaction) => {
    const grant = await Grant.create(data, { transaction });
    await audit(actor, 'grant', grant.id, 'grant_created', grant.title, transaction);
    return grant;
  });
}

export async function updateGrant(id, data, actor) {
  return sequelize.transaction(async (transaction) => {
    const grant = await findGrant(id, { transaction, lock: transaction.LOCK.UPDATE });
    await grant.update(data, { transaction });
    await audit(actor, 'grant', id, 'grant_updated', grant.title, transaction);
    return grant;
  });
}

export async function deleteGrant(id, actor) {
  await sequelize.transaction(async (transaction) => {
    const grant = await findGrant(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (await GrantApplication.count({ where: { grantId: id }, transaction })) {
      throw new ApiError(409, 'GRANT_HAS_APPLICATIONS', 'The grant has applications');
    }
    await grant.destroy({ transaction });
    await audit(actor, 'grant', id, 'grant_deleted', grant.title, transaction);
  });
}
