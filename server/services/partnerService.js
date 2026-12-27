import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Business, Commission, Partner, Referral, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { containsText, paginate } from '../utils/query.js';
import { sumCommissions } from './commissionService.js';
import { audit } from './recordAccess.js';
import { getUpdates, namesOf } from './updateService.js';

const PENDING = ['New', 'Contacted', 'Interested'];
const LIST_LENGTH = 6;

const notFound = () => new ApiError(404, 'RECORD_NOT_FOUND', 'Record not found');

async function getTotals(partnerId) {
  const count = (where) => Referral.count({ where: { partnerId, ...where } });
  const [referrals, pending, converted, commissions] = await Promise.all([
    count(),
    count({ status: PENDING }),
    count({ status: 'Converted' }),
    sumCommissions({ partnerId }),
  ]);
  return { referrals, pending, converted, commissions };
}

const account = { model: User, as: 'user', attributes: ['id', 'fullName', 'email', 'role', 'isActive'] };

export async function listPartners({ search, page }) {
  const where = {};
  if (search) {
    const fields = ['$user.full_name$', '$user.email$', 'referralCode', 'companyName'];
    where[Op.or] = fields.map((field) => ({ [field]: containsText(search) }));
  }
  const result = await paginate(Partner, page, {
    where,
    include: [account],
    order: [[account, 'fullName', 'ASC'], ['id', 'ASC']],
  });
  const items = await Promise.all(
    result.items.map(async (partner) => ({
      ...partner.toJSON(),
      totals: await getTotals(partner.id),
    }))
  );
  return { ...result, items };
}

export async function getPartner(id) {
  const business = { model: Business, as: 'business', attributes: ['id', 'name'] };
  const partner = await Partner.findByPk(id, {
    include: [
      account,
      { model: Referral, as: 'referrals', separate: true, include: [business], order: [['id', 'DESC']] },
      {
        model: Commission,
        as: 'commissions',
        separate: true,
        include: [{ model: Referral, as: 'referral', attributes: ['id'], include: [business] }],
        order: [['id', 'DESC']],
      },
    ],
  });
  if (!partner) throw notFound();
  return { ...partner.toJSON(), totals: await getTotals(id) };
}

const REFERRAL_FIELDS = ['id', 'referralDate', 'status'];
const COMMISSION_FIELDS = ['id', 'amount', 'currency', 'status', 'paymentDate', 'createdAt'];
const businessName = { model: Business, as: 'business', attributes: ['name'] };
const newestFirst = [['id', 'DESC']];

export async function getDashboard(user) {
  const { partnerId } = user;
  const [partner, totals, referrals, commissions] = await Promise.all([
    Partner.findByPk(partnerId, { attributes: ['referralCode', 'companyName'] }),
    getTotals(partnerId),
    Referral.findAll({
      attributes: REFERRAL_FIELDS,
      where: { partnerId },
      include: [businessName],
      order: newestFirst,
    }),
    Commission.findAll({
      attributes: ['id'],
      where: { partnerId },
      include: [{ model: Referral, as: 'referral', attributes: ['id'], include: [businessName] }],
    }),
  ]);
  const updates = await getUpdates(
    {
      referral: namesOf(referrals, (referral) => referral.business.name),
      commission: namesOf(commissions, (commission) => commission.referral.business.name),
    },
    LIST_LENGTH
  );
  return { partner, totals, referrals: referrals.slice(0, LIST_LENGTH), updates };
}

export async function listOwnReferrals({ search, page, ...filters }, user) {
  const where = { ...filters, partnerId: user.partnerId };
  if (search) where['$business.name$'] = containsText(search);
  return paginate(Referral, page, {
    attributes: REFERRAL_FIELDS,
    where,
    include: [businessName],
    order: [['referralDate', 'DESC'], ['id', 'DESC']],
  });
}

export async function getOwnReferral(id, user) {
  const referral = await Referral.findOne({
    attributes: REFERRAL_FIELDS,
    where: { id, partnerId: user.partnerId },
    include: [
      businessName,
      {
        model: Commission,
        as: 'commissions',
        attributes: [...COMMISSION_FIELDS, 'referralId'],
        separate: true,
        order: newestFirst,
      },
    ],
  });
  if (!referral) throw notFound();
  return {
    ...referral.toJSON(),
    updates: await getUpdates({ referral: { [id]: referral.business.name } }, 20),
  };
}

export async function listOwnCommissions({ search, page, ...filters }, user) {
  const own = { partnerId: user.partnerId };
  const where = { ...filters, ...own };
  if (search) where['$referral.business.name$'] = containsText(search);
  const [result, totals] = await Promise.all([
    paginate(Commission, page, {
      attributes: COMMISSION_FIELDS,
      where,
      include: [
        { model: Referral, as: 'referral', attributes: REFERRAL_FIELDS, include: [businessName] },
      ],
      order: newestFirst,
    }),
    sumCommissions(own),
  ]);
  return { ...result, totals };
}

export async function getOwnProfile(user) {
  const partner = await Partner.findByPk(user.partnerId, {
    attributes: ['id', 'referralCode', 'companyName', 'phone'],
  });
  const { id, fullName, email, role, createdAt } = user;
  return { partner, user: { id, fullName, email, role, createdAt } };
}

export async function updateOwnProfile({ fullName, companyName, phone }, user) {
  await sequelize.transaction(async (transaction) => {
    await user.update({ fullName }, { transaction });
    await Partner.update({ companyName, phone }, { where: { id: user.partnerId }, transaction });
    await audit(user, 'user', user.id, 'account_updated', 'Updated own profile', transaction);
  });
  return getOwnProfile(user);
}
