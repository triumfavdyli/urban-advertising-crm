import { Op, col, fn, literal } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Business, Commission, Partner, Referral, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { today } from '../utils/dates.js';
import { containsText, paginate } from '../utils/query.js';
import { audit, invalidField, person } from './recordAccess.js';
import { partnerInclude } from './referralService.js';

const referralInclude = {
  model: Referral,
  as: 'referral',
  attributes: ['id', 'status'],
  include: [{ model: Business, as: 'business', attributes: ['id', 'name'] }],
};

const joinOnly = ({ include = [], ...join }) => ({
  ...join,
  attributes: [],
  include: include.map(joinOnly),
});

export async function sumCommissions(where, include = []) {
  const sumIf = (condition) => fn('COALESCE', fn('SUM', literal(condition)), 0);
  const [sums] = await Commission.findAll({
    attributes: [
      [fn('COALESCE', fn('SUM', col('Commission.amount')), 0), 'total'],
      [sumIf("IF(`Commission`.`status` = 'Paid', `Commission`.`amount`, 0)"), 'paid'],
      [sumIf("IF(`Commission`.`status` <> 'Paid', `Commission`.`amount`, 0)"), 'unpaid'],
    ],
    where,
    include: include.map(joinOnly),
    raw: true,
  });
  return sums;
}

export async function listCommissions({ search, page, ...filters }) {
  const conditions = [filters];
  if (search) {
    const fields = ['$referral.business.name$', '$partner.referral_code$', '$partner.user.full_name$'];
    conditions.push({ [Op.or]: fields.map((field) => ({ [field]: containsText(search) })) });
  }
  const where = { [Op.and]: conditions };
  const include = [partnerInclude, referralInclude];
  const [result, totals] = await Promise.all([
    paginate(Commission, page, {
      where,
      include,
      order: [['id', 'DESC']],
    }),
    sumCommissions(where, include),
  ]);
  return { ...result, totals };
}

export async function getCommissionOptions() {
  const user = { model: User, as: 'user', attributes: [...person.attributes, 'isActive'] };
  const business = { model: Business, as: 'business', attributes: ['id', 'name'] };
  const [partners, referrals] = await Promise.all([
    Partner.findAll({
      attributes: ['id', 'referralCode'],
      include: [user],
      order: [[user, 'fullName', 'ASC'], ['id', 'ASC']],
    }),
    Referral.findAll({
      attributes: ['id', 'partnerId', 'status'],
      include: [business],
      order: [[business, 'name', 'ASC'], ['id', 'ASC']],
    }),
  ]);
  return { partners, referrals };
}

const withPaymentDate = (data) => ({
  ...data,
  paymentDate: data.status === 'Paid' ? (data.paymentDate ?? today()) : null,
});

export async function createCommission({ referralId, ...data }, actor) {
  return sequelize.transaction(async (transaction) => {
    const referral = await Referral.findByPk(referralId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!referral) throw invalidField('referralId', 'Referral not found');
    const commission = await Commission.create(
      { ...withPaymentDate(data), referralId, partnerId: referral.partnerId },
      { transaction }
    );
    const description = `Status: ${commission.status}`;
    await audit(actor, 'commission', commission.id, 'commission_created', description, transaction);
    return commission;
  });
}

async function findCommission(id, transaction) {
  const commission = await Commission.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!commission) throw new ApiError(404, 'RECORD_NOT_FOUND', 'Commission not found');
  return commission;
}

export async function updateCommission(id, { referralId, ...data }, actor) {
  return sequelize.transaction(async (transaction) => {
    const commission = await findCommission(id, transaction);
    const { status: oldStatus, amount: oldAmount } = commission;
    await commission.update(withPaymentDate(data), { transaction });
    if (commission.status !== oldStatus) {
      const description = `Status: ${oldStatus} -> ${commission.status}`;
      await audit(actor, 'commission', id, 'commission_status_changed', description, transaction);
    }
    if (Number(commission.amount) !== Number(oldAmount)) {
      const description = `Amount: ${oldAmount} -> ${commission.amount}`;
      await audit(actor, 'commission', id, 'commission_amount_changed', description, transaction);
    }
    return commission;
  });
}

export async function deleteCommission(id, actor) {
  await sequelize.transaction(async (transaction) => {
    const commission = await findCommission(id, transaction);
    if (commission.status === 'Paid') {
      throw new ApiError(409, 'COMMISSION_PAID', 'A paid commission cannot be deleted');
    }
    await commission.destroy({ transaction });
    const description = `Referral ${commission.referralId}, amount ${commission.amount}`;
    await audit(actor, 'commission', id, 'commission_deleted', description, transaction);
  });
}
