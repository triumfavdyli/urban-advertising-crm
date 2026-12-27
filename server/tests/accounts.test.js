import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  Activity,
  AuditLog,
  Business,
  ClientProfile,
  Commission,
  Document,
  Grant,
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
import {
  cleanUp,
  createBusiness,
  createUser,
  login,
  request,
  startServer,
  trackGrant,
  uniqueEmail,
} from './helpers.js';

let admin;
let cookie;

const call = (method, path, body) => request(method, `/accounts${path}`, { body, cookie });

before(async () => {
  await startServer();
  admin = await createUser('admin');
  cookie = (await login(admin)).cookie;
});
after(cleanUp);

test('accounts are listed with their linked records, without passwords', async () => {
  const partner = await createUser('partner');
  await Partner.create({ userId: partner.id, referralCode: `T-${partner.id}` });
  const client = await createUser('client');
  const business = await createBusiness({ name: 'Linked', status: 'Active Client' });
  await ClientProfile.create({ userId: client.id, businessId: business.id });

  const find = async (user) => call('GET', `?search=${user.email}`);
  const partnerRow = await find(partner);
  assert.equal(partnerRow.body.total, 1);
  assert.equal(partnerRow.body.items[0].partner.referralCode, `T-${partner.id}`);
  assert.equal((await find(client)).body.items[0].clientProfile.business.name, 'Linked');
  assert.doesNotMatch(partnerRow.text, /password|\$2b\$/);

  const clients = await call('GET', '?role=client');
  assert.ok(clients.body.items.every((user) => user.role === 'client'));
});

test('admin edits an account; the password changes only when given', async () => {
  const user = await createUser('employee');
  const email = uniqueEmail();
  const edited = await call('PUT', `/${user.id}`, { fullName: 'Edited', email, password: '' });
  assert.equal(edited.status, 200);
  assert.doesNotMatch(edited.text, /password|\$2b\$/);
  assert.equal((await login({ email })).body.user.fullName, 'Edited');

  await call('PUT', `/${user.id}`, { fullName: 'Edited', email, password: 'New-password-1' });
  assert.equal((await login({ email })).status, 401);
  assert.equal((await login({ email }, 'New-password-1')).status, 200);

  const duplicate = await call('PUT', `/${user.id}`, { fullName: 'Edited', email: admin.email });
  assert.equal(duplicate.status, 409);
  assert.ok(duplicate.body.fields.email);
  assert.equal((await call('PUT', '/2147483647', { fullName: 'Edited', email })).status, 404);
});

test('partner details are edited, and the referral code stays the same', async () => {
  const user = await createUser('partner');
  const partner = await Partner.create({ userId: user.id, referralCode: `T-${user.id}` });
  const body = { fullName: 'P P', email: user.email, companyName: 'Firm', referralCode: 'OTHER' };
  assert.equal((await call('PUT', `/${user.id}`, body)).status, 200);
  await partner.reload();
  assert.deepEqual([partner.companyName, partner.referralCode], ['Firm', `T-${user.id}`]);
});

test('only staff roles can be exchanged', async () => {
  const change = (user, role) =>
    call('PUT', `/${user.id}`, { fullName: user.fullName, email: user.email, role });
  const employee = await createUser('employee');
  assert.equal((await change(employee, 'admin')).body.user.role, 'admin');
  assert.equal((await change(employee, 'employee')).body.user.role, 'employee');
  assert.equal((await change(employee, 'client')).status, 400);
  const client = await createUser('client');
  assert.equal((await change(client, 'admin')).body.code, 'ROLE_NOT_CHANGEABLE');
});

test('accounts can be deactivated and activated again', async () => {
  const user = await createUser('employee');
  const set = (isActive) => call('PATCH', `/${user.id}/status`, { isActive });
  assert.equal((await set(false)).status, 200);
  assert.equal((await login(user)).body.code, 'ACCOUNT_INACTIVE');
  await set(true);
  assert.equal((await login(user)).status, 200);
});

test('admins cannot lock themselves out', async () => {
  const off = await call('PATCH', `/${admin.id}/status`, { isActive: false });
  assert.equal(off.body.code, 'OWN_ACCOUNT');
  const { fullName, email } = admin;
  const demote = await call('PUT', `/${admin.id}`, { fullName, email, role: 'employee' });
  assert.equal(demote.body.code, 'OWN_ACCOUNT');
  assert.equal((await call('PUT', `/${admin.id}`, { fullName, email, role: 'admin' })).status, 200);
});

test('accounts without CRM records are deleted for good', async () => {
  const business = await createBusiness({ status: 'Active Client' });
  for (const role of ['employee', 'client', 'partner', 'admin']) {
    const user = await createUser(role);
    if (role === 'client') {
      await ClientProfile.create({ userId: user.id, businessId: business.id });
      await Notification.create({ userId: user.id, title: 'T', message: 'M' });
    }
    if (role === 'partner') await Partner.create({ userId: user.id, referralCode: `T-${user.id}` });
    const session = (await login(user)).cookie;

    assert.equal((await call('DELETE', `/${user.id}`)).status, 204, role);
    assert.equal(await User.findByPk(user.id), null);
    assert.equal((await login(user)).body.code, 'INVALID_CREDENTIALS');
    assert.equal((await request('GET', '/auth/me', { cookie: session })).status, 401);
    assert.equal((await call('GET', `?search=${user.email}`)).body.total, 0);
    for (const Model of [ClientProfile, Partner, Notification]) {
      assert.equal(await Model.count({ where: { userId: user.id } }), 0);
    }
    const entry = await AuditLog.findOne({ where: { action: 'account_deleted', entityId: user.id } });
    assert.equal(entry.userId, admin.id);
    assert.ok(entry.description.includes(user.email));
    assert.equal((await call('DELETE', `/${user.id}`)).body.code, 'ACCOUNT_NOT_FOUND');
  }
  assert.ok(await Business.findByPk(business.id));
});

test('an account with CRM records is kept, and the reasons are given', async () => {
  const business = await createBusiness({ status: 'Active Client' });
  const businessId = business.id;
  const grant = await Grant.create({ title: 'T', institution: 'I', status: 'Open' });
  trackGrant(grant.id);
  const now = new Date();
  const kinds = {
    businesses: (id) => createBusiness({ assignedEmployeeId: id }),
    leads: (id) => Lead.create({ businessId, assignedEmployeeId: id, status: 'New', source: 'Other' }),
    activities: (id) =>
      Activity.create({ businessId, userId: id, type: 'Call', title: 'T', description: 'T', activityDate: now }),
    projects: (id) => Project.create({ businessId, assignedEmployeeId: id, name: 'T' }),
    applications: (id) =>
      GrantApplication.create({ businessId, grantId: grant.id, submittedById: id }),
    documents: (id) =>
      Document.create({
        businessId,
        uploadedById: id,
        fileName: 'a.pdf',
        storagePath: `test-${id}`,
        mimeType: 'application/pdf',
        fileSize: 1,
      }),
    serviceRequests: (id) =>
      ServiceRequest.create({
        businessId,
        createdById: id,
        subject: 'T',
        description: 'T',
        requestType: 'Other',
      }),
    history: (id) =>
      AuditLog.create({ userId: id, action: 'grant_updated', entityType: 'grant', entityId: grant.id }),
  };
  for (const [name, create] of Object.entries(kinds)) {
    const user = await createUser('employee');
    const record = await create(user.id);
    const { status, body } = await call('DELETE', `/${user.id}`);
    assert.equal(status, 409, name);
    assert.equal(body.code, 'ACCOUNT_HAS_RECORDS');
    assert.deepEqual(body.details, { records: { [name]: 1 } });
    const before = record.toJSON();
    await record.reload();
    for (const key of Object.keys(before).filter((field) => /Id$/.test(field))) {
      assert.equal(record[key], before[key], `${name}.${key}`);
    }
    assert.equal((await login(user)).status, 200);
  }

  const [assigned, creator] = [await createUser('employee'), await createUser('employee')];
  await Task.create({ title: 'T', dueDate: '2026-01-01', assignedUserId: assigned.id, createdById: creator.id });
  for (const user of [assigned, creator]) {
    const { body } = await call('DELETE', `/${user.id}`);
    assert.deepEqual(body.details, { records: { tasks: 1 } });
  }

  const partnerUser = await createUser('partner');
  const partner = await Partner.create({ userId: partnerUser.id, referralCode: `T-${partnerUser.id}` });
  const referral = await Referral.create({ partnerId: partner.id, businessId, referralDate: '2026-01-01' });
  await Commission.create({ partnerId: partner.id, referralId: referral.id, amount: 5 });
  const { body } = await call('DELETE', `/${partnerUser.id}`);
  assert.deepEqual(body.details, { records: { referrals: 1, commissions: 1 } });
  assert.ok(await Partner.findByPk(partner.id));
});

test('changes of the own profile do not prevent deletion', async () => {
  const user = await createUser('employee');
  await AuditLog.create({
    userId: user.id,
    action: 'password_changed',
    entityType: 'user',
    entityId: user.id,
  });
  assert.equal((await call('DELETE', `/${user.id}`)).status, 204);
  await AuditLog.destroy({ where: { entityType: 'user', entityId: user.id } });
});

test('only admins delete accounts, and never their own', async () => {
  const target = await createUser('employee');
  const path = `/accounts/${target.id}`;
  assert.equal((await request('DELETE', path)).status, 401);
  for (const role of ['employee', 'client', 'partner']) {
    const other = (await login(await createUser(role))).cookie;
    assert.equal((await request('DELETE', path, { cookie: other })).status, 403, role);
  }
  assert.ok(await User.findByPk(target.id));
  assert.equal((await call('DELETE', `/${admin.id}`)).body.code, 'OWN_ACCOUNT');
  assert.ok(await User.findByPk(admin.id));
});

test('two admins who delete each other at once cannot both succeed', async () => {
  for (let round = 0; round < 5; round++) {
    const pair = [await createUser('admin'), await createUser('admin')];
    const sessions = await Promise.all(pair.map(async (user) => (await login(user)).cookie));
    const statuses = await Promise.all(
      sessions.map((other, i) =>
        request('DELETE', `/accounts/${pair[1 - i].id}`, { cookie: other }).then((r) => r.status)
      )
    );
    assert.equal(statuses.filter((status) => status === 204).length, 1, String(statuses));
    assert.ok(statuses.every((status) => [204, 401, 403].includes(status)), String(statuses));
    assert.equal(await User.count({ where: { id: pair.map(({ id }) => id) } }), 1);
  }
});
