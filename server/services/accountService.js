import { randomInt } from 'node:crypto';
import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import {
  Activity,
  AuditLog,
  Business,
  ClientProfile,
  Commission,
  Document,
  GrantApplication,
  Lead,
  Notification,
  Partner,
  Project,
  Referral,
  ServiceRequest,
  Task,
  User,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { containsText, paginate } from '../utils/query.js';

const CODE_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateReferralCode() {
  const pick = () => CODE_CHARACTERS[randomInt(CODE_CHARACTERS.length)];
  return `URB-${Array.from({ length: 8 }, pick).join('')}`;
}

const audit = (actor, user, action, description, transaction) =>
  AuditLog.create(
    { userId: actor.id, action, entityType: 'user', entityId: user.id, description },
    { transaction }
  );

async function createAccount(role, { fullName, email, password }, actor, createLinkedRecord) {
  const hash = await hashPassword(password);
  return sequelize.transaction(async (transaction) => {
    const user = await User.create({ fullName, email, password: hash, role }, { transaction });
    const linked = await createLinkedRecord?.(user, transaction);
    await audit(actor, user, 'account_created', `Created ${role} account`, transaction);
    return { user, linked };
  });
}

export async function createEmployee(data, actor) {
  const { user } = await createAccount('employee', data, actor);
  return { user };
}

export async function createPartner(data, actor) {
  const { companyName, phone, notes, referralCode = generateReferralCode() } = data;
  const { user, linked } = await createAccount('partner', data, actor, (created, transaction) =>
    Partner.create(
      { userId: created.id, referralCode, companyName, phone, notes },
      { transaction }
    )
  );
  return { user, partner: linked };
}

export async function createClient(data, actor) {
  const { user, linked } = await createAccount(
    'client',
    data,
    actor,
    async (created, transaction) => {
      const business = await Business.findByPk(data.businessId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!business) throw new ApiError(404, 'BUSINESS_NOT_FOUND', 'Business not found');
      if (actor.role !== 'admin' && business.assignedEmployeeId !== actor.id) {
        throw new ApiError(403, 'BUSINESS_NOT_ASSIGNED', 'This business is not assigned to you');
      }
      if (business.status !== 'Active Client') {
        throw new ApiError(409, 'BUSINESS_NOT_ACTIVE', 'The business is not an active client');
      }
      return ClientProfile.create({ userId: created.id, businessId: business.id }, { transaction });
    }
  );
  return { user, clientProfile: linked };
}

export async function listAccounts({ search, role, page }) {
  const where = role ? { role } : {};
  if (search) where[Op.or] = [{ fullName: containsText(search) }, { email: containsText(search) }];
  return paginate(User, page, {
    where,
    include: [
      { model: Partner, as: 'partner' },
      {
        model: ClientProfile,
        as: 'clientProfile',
        include: { model: Business, as: 'business', attributes: ['id', 'name'] },
      },
    ],
    order: [
      ['fullName', 'ASC'],
      ['id', 'ASC'],
    ],
  });
}

async function findAccount(id, transaction) {
  const user = await User.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!user) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Account not found');
  return user;
}

function refuseOwnAccount(user, actor) {
  if (user.id === actor.id) {
    throw new ApiError(409, 'OWN_ACCOUNT', 'You cannot do this to your own account');
  }
}

export async function updateAccount(id, data, actor) {
  const { fullName, email, role, password, companyName, phone, notes } = data;
  const hash = password && (await hashPassword(password));

  return sequelize.transaction(async (transaction) => {
    const user = await findAccount(id, transaction);
    const changes = { fullName, email };

    if (role && role !== user.role) {
      if (!['admin', 'employee'].includes(user.role)) {
        throw new ApiError(400, 'ROLE_NOT_CHANGEABLE', 'This role cannot be changed');
      }
      refuseOwnAccount(user, actor);
      changes.role = role;
    }
    if (hash) changes.password = hash;

    const description = changes.role ? `Role: ${user.role} -> ${role}` : 'Updated account';
    await user.update(changes, { transaction });
    if (user.role === 'partner') {
      await Partner.update({ companyName, phone, notes }, { where: { userId: id }, transaction });
    }
    await audit(actor, user, 'account_updated', description, transaction);
    return user;
  });
}

export async function setAccountActive(id, isActive, actor) {
  return sequelize.transaction(async (transaction) => {
    const user = await findAccount(id, transaction);
    refuseOwnAccount(user, actor);
    await user.update({ isActive }, { transaction });
    const action = isActive ? 'account_activated' : 'account_deactivated';
    await audit(actor, user, action, null, transaction);
    return user;
  });
}

async function countRecords(userId, partner, transaction) {
  const records = {
    businesses: [Business, { assignedEmployeeId: userId }],
    leads: [Lead, { assignedEmployeeId: userId }],
    activities: [Activity, { userId }],
    tasks: [Task, { [Op.or]: [{ assignedUserId: userId }, { createdById: userId }] }],
    projects: [Project, { assignedEmployeeId: userId }],
    applications: [GrantApplication, { submittedById: userId }],
    documents: [Document, { uploadedById: userId }],
    serviceRequests: [ServiceRequest, { createdById: userId }],
    ...(partner && {
      referrals: [Referral, { partnerId: partner.id }],
      commissions: [Commission, { partnerId: partner.id }],
    }),
    history: [
      AuditLog,
      { userId, [Op.not]: { [Op.and]: [{ entityType: 'user' }, { entityId: userId }] } },
    ],
  };
  const counts = {};
  for (const [name, [Model, where]] of Object.entries(records)) {
    const count = await Model.count({ where, transaction });
    if (count > 0) counts[name] = count;
  }
  return counts;
}

export async function deleteAccount(id, actor) {
  await sequelize.transaction(async (transaction) => {
    const lock = transaction.LOCK.UPDATE;
    refuseOwnAccount({ id }, actor);
    // The admin who deletes must still be active and cannot delete themselves, so an
    // active admin always remains, also when two admins delete each other at once.
    // Locked by id and in a fixed order: this blocks neither the other accounts nor
    // a second deletion.
    const users = await User.findAll({
      where: { id: [actor.id, id] },
      order: ['id'],
      transaction,
      lock,
    });
    const admin = users.find((user) => user.id === actor.id);
    if (!admin?.isActive || admin.role !== 'admin') {
      throw new ApiError(403, 'FORBIDDEN', 'Only an active admin can delete accounts');
    }
    const user = users.find((item) => item.id === id);
    if (!user) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Account not found');

    const partner = await Partner.findOne({ where: { userId: id }, transaction, lock });

    const records = await countRecords(id, partner, transaction);
    if (Object.keys(records).length > 0) {
      const message = 'CRM records depend on this account';
      throw new ApiError(409, 'ACCOUNT_HAS_RECORDS', message, undefined, { records });
    }
    await Notification.destroy({ where: { userId: id }, transaction });
    await ClientProfile.destroy({ where: { userId: id }, transaction });
    await partner?.destroy({ transaction });
    await user.destroy({ transaction });
    const description = `Deleted ${user.role} account: ${user.fullName}, ${user.email}`;
    await audit(actor, user, 'account_deleted', description, transaction);
  });
}

export async function updateOwnProfile({ fullName }, user) {
  return sequelize.transaction(async (transaction) => {
    await user.update({ fullName }, { transaction });
    await audit(user, user, 'account_updated', 'Updated own profile', transaction);
    return user;
  });
}

export async function changeOwnPassword({ currentPassword, newPassword }, user) {
  const { password } = await User.scope('withPassword').findByPk(user.id);
  if (!(await verifyPassword(currentPassword, password))) {
    throw new ApiError(400, 'WRONG_PASSWORD', 'The current password is incorrect', {
      currentPassword: ['Incorrect'],
    });
  }
  const hash = await hashPassword(newPassword);
  // Whole seconds, like the start time inside session tokens.
  const passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  await sequelize.transaction(async (transaction) => {
    await user.update({ password: hash, passwordChangedAt }, { transaction });
    await audit(user, user, 'password_changed', null, transaction);
    if (user.role === 'client') {
      await Notification.create(
        {
          userId: user.id,
          title: 'Fjalëkalimi u ndryshua',
          message: 'Nëse nuk e ke ndryshuar ti, kontakto menjëherë administratorin.',
        },
        { transaction }
      );
    }
  });
}
