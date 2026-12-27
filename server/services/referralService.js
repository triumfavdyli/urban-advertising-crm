import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Commission, Partner, Referral, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { containsText, paginate } from '../utils/query.js';
import { today } from '../utils/dates.js';
import {
  accessibleRecords,
  audit,
  businessInclude,
  findOwnBusiness,
  findRecord,
  invalidField,
  person,
} from './recordAccess.js';

export const partnerInclude = {
  model: Partner,
  as: 'partner',
  attributes: ['id', 'referralCode', 'companyName'],
  include: [{ model: User, as: 'user', ...person }],
};
const include = [businessInclude, partnerInclude];

export async function listReferrals({ search, page, ...filters }, user) {
  const conditions = [filters, accessibleRecords(user)];
  if (search) {
    const fields = ['$business.name$', '$partner.referral_code$', '$partner.user.full_name$'];
    conditions.push({ [Op.or]: fields.map((field) => ({ [field]: containsText(search) })) });
  }
  return paginate(Referral, page, {
    where: { [Op.and]: conditions },
    include,
    order: [
      ['referralDate', 'DESC'],
      ['id', 'DESC'],
    ],
  });
}

export async function getReferral(id, user) {
  await findRecord(Referral, id, user);
  const business = {
    ...businessInclude,
    include: [{ model: User, as: 'assignedEmployee', ...person }],
  };
  const commissions = { model: Commission, as: 'commissions', separate: true, order: [['id', 'DESC']] };
  return Referral.findByPk(id, {
    include: [business, partnerInclude, ...(user.role === 'admin' ? [commissions] : [])],
  });
}

function checkDate(referralDate) {
  if (referralDate > today()) throw invalidField('referralDate', 'Must not be in the future');
}

export async function createReferral({ businessId, referralCode, ...data }, actor) {
  checkDate(data.referralDate);
  return sequelize.transaction(async (transaction) => {
    const business = await findOwnBusiness(businessId, actor, transaction);
    const partner = await Partner.findOne({
      where: { referralCode },
      include: { model: User, as: 'user', attributes: ['id'], where: { isActive: true } },
      transaction,
    });
    if (!partner) {
      throw new ApiError(400, 'REFERRAL_CODE_UNKNOWN', 'No active partner has this code');
    }

    const pair = { businessId: business.id, partnerId: partner.id };
    if (await Referral.count({ where: pair, transaction })) {
      throw new ApiError(409, 'REFERRAL_EXISTS', 'This referral already exists');
    }
    const referral = await Referral.create({ ...data, ...pair }, { transaction });
    const description = `Status: ${referral.status}`;
    await audit(actor, 'referral', referral.id, 'referral_created', description, transaction);
    return referral;
  });
}

export async function updateReferral(id, { referralDate, status, notes }, actor) {
  if (referralDate) checkDate(referralDate);
  return sequelize.transaction(async (transaction) => {
    const referral = await findRecord(Referral, id, actor, undefined, transaction);
    const oldStatus = referral.status;
    await referral.update({ referralDate, status, notes }, { transaction });
    if (status !== oldStatus) {
      const description = `Status: ${oldStatus} -> ${status}`;
      await audit(actor, 'referral', id, 'referral_status_changed', description, transaction);
    }
    return referral;
  });
}

export async function deleteReferral(id, actor) {
  await sequelize.transaction(async (transaction) => {
    const referral = await findRecord(Referral, id, actor, undefined, transaction);
    if (await Commission.count({ where: { referralId: id }, transaction })) {
      throw new ApiError(409, 'REFERRAL_HAS_COMMISSIONS', 'The referral has commissions');
    }
    await referral.destroy({ transaction });
    const description = `Business ${referral.businessId}, partner ${referral.partnerId}`;
    await audit(actor, 'referral', id, 'referral_deleted', description, transaction);
  });
}
