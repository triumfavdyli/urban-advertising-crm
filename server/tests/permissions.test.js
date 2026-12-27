import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { AuditLog, Business, ClientProfile, Partner, User } from '../models/index.js';
import {
  PASSWORD,
  cleanUp,
  createBusiness,
  createUser,
  login,
  request,
  startServer,
  trackUser,
  uniqueEmail,
} from './helpers.js';

const users = {};
const cookies = {};
const businesses = {};

const newAccount = (extra) => ({
  fullName: 'New Account',
  email: uniqueEmail(),
  password: PASSWORD,
  ...extra,
});

async function create(type, role, extra) {
  const response = await request('POST', `/accounts/${type}`, {
    body: newAccount(extra),
    cookie: cookies[role],
  });
  if (response.status === 201) trackUser(response.body.user.id);
  return response;
}

before(async () => {
  await startServer();
  for (const role of ['admin', 'employee', 'client', 'partner']) {
    users[role] = await createUser(role);
    cookies[role] = (await login(users[role])).cookie;
  }
  const assigned = { assignedEmployeeId: users.employee.id };
  businesses.active = await createBusiness({
    ...assigned,
    status: 'Active Client',
    notes: 'INTERNAL',
  });
  businesses.lead = await createBusiness({ ...assigned, status: 'Lead' });
  businesses.unassigned = await createBusiness({ status: 'Active Client' });
  await ClientProfile.create({ userId: users.client.id, businessId: businesses.active.id });
  await Partner.create({ userId: users.partner.id, referralCode: `T-${users.partner.id}` });
});
after(cleanUp);

test('each endpoint accepts only its permitted roles', async () => {
  const permitted = {
    'POST /accounts/employees': ['admin'],
    'POST /accounts/partners': ['admin'],
    'POST /accounts/clients': ['admin', 'employee'],
    'GET /accounts': ['admin'],
    'PUT /accounts/1': ['admin'],
    'PATCH /accounts/1/status': ['admin'],
    'GET /crm/businesses': ['admin', 'employee'],
    'GET /crm/businesses/options': ['admin', 'employee'],
    'POST /crm/businesses': ['admin', 'employee'],
    'GET /crm/form-options': ['admin', 'employee'],
    'GET /crm/leads': ['admin', 'employee'],
    'POST /crm/leads': ['admin', 'employee'],
    'GET /crm/activities': ['admin', 'employee'],
    'POST /crm/activities': ['admin', 'employee'],
    'GET /crm/tasks': ['admin', 'employee'],
    'POST /crm/tasks': ['admin', 'employee'],
    'GET /crm/grants': ['admin', 'employee'],
    'GET /crm/grants/options': ['admin', 'employee'],
    'POST /crm/grants': ['admin', 'employee'],
    'GET /crm/applications': ['admin', 'employee'],
    'GET /crm/applications/options': ['admin', 'employee'],
    'POST /crm/applications': ['admin', 'employee'],
    'GET /crm/projects': ['admin', 'employee'],
    'POST /crm/projects': ['admin', 'employee'],
    'GET /client/business': ['client'],
    'GET /partner/profile': ['partner'],
    'GET /partner/dashboard': ['partner'],
    'GET /partner/referrals': ['partner'],
    'GET /partner/commissions': ['partner'],
    'GET /crm/referrals': ['admin', 'employee'],
    'GET /crm/partners': ['admin'],
    'GET /crm/ai/status': ['admin', 'employee'],
    'GET /crm/commissions': ['admin'],
    'GET /crm/commissions/options': ['admin'],
    'POST /crm/commissions': ['admin'],
  };
  for (const [endpoint, roles] of Object.entries(permitted)) {
    const [method, path] = endpoint.split(' ');
    const body = method === 'GET' ? undefined : {};
    const allowed = method === 'GET' ? 200 : 400;
    assert.equal((await request(method, path, { body })).status, 401, `${endpoint} anonymous`);
    for (const role of Object.keys(users)) {
      const { status } = await request(method, path, { body, cookie: cookies[role] });
      assert.equal(status, roles.includes(role) ? allowed : 403, `${endpoint} as ${role}`);
    }
  }
});

test('admin creates an employee, who can log in', async () => {
  const response = await create('employees', 'admin', { role: 'admin' });
  assert.equal(response.status, 201);
  assert.equal(response.body.user.role, 'employee');
  assert.doesNotMatch(response.text, /password|\$2b\$/);
  assert.equal((await login(response.body.user)).status, 200);

  const log = await AuditLog.findOne({ where: { entityId: response.body.user.id } });
  assert.equal(log.userId, users.admin.id);
});

test('admin creates partners with unique referral codes', async () => {
  const generated = await create('partners', 'admin');
  assert.match(generated.body.partner.referralCode, /^URB-[A-Z0-9]{8}$/);

  const referralCode = `TEST-${users.admin.id}`;
  assert.equal((await create('partners', 'admin', { referralCode })).status, 201);

  const email = uniqueEmail();
  const duplicate = await create('partners', 'admin', { referralCode, email });
  assert.equal(duplicate.status, 409);
  assert.ok(duplicate.body.fields.referralCode);
  assert.equal(await User.count({ where: { email } }), 0, 'user must be rolled back');
});

test('duplicate emails and weak passwords are rejected', async () => {
  const duplicate = await create('employees', 'admin', { email: users.admin.email });
  assert.equal(duplicate.status, 409);
  assert.ok(duplicate.body.fields.email);
  for (const password of ['short', 'ë'.repeat(40)]) {
    const weak = await create('employees', 'admin', { password });
    assert.equal(weak.status, 400);
    assert.ok(weak.body.fields.password);
  }
});

test('client accounts require an active, permitted business', async () => {
  const attempt = async (role, businessId) =>
    (await create('clients', role, { businessId })).status;
  assert.equal(await attempt('employee', businesses.active.id), 201);
  assert.equal(await attempt('employee', businesses.lead.id), 409);
  assert.equal(await attempt('employee', businesses.unassigned.id), 403);
  assert.equal(await attempt('admin', businesses.unassigned.id), 201);
  assert.equal(await attempt('admin', 2147483647), 404);
  assert.equal(await Business.count({ where: { id: businesses.active.id } }), 1);
});

test('portals return only the own record, without internal fields', async () => {
  const client = await request('GET', '/client/business', { cookie: cookies.client });
  assert.equal(client.body.business.id, businesses.active.id);
  assert.doesNotMatch(client.text, /INTERNAL|notes|assignedEmployee|source/);

  const partner = await request('GET', '/partner/profile', { cookie: cookies.partner });
  assert.equal(partner.body.partner.referralCode, `T-${users.partner.id}`);
});
