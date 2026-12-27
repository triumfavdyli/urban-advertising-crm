import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Activity, AuditLog, Business, Contact, Lead, Task } from '../models/index.js';
import {
  cleanUp,
  createBusiness,
  createUser,
  login,
  request,
  startServer,
  trackBusiness,
} from './helpers.js';

const users = {};
const cookies = {};
const tag = `T${Date.now()}`;

const valid = (extra) => ({
  name: `${tag} New`,
  sector: 'Test',
  municipality: 'Test',
  status: 'Prospect',
  source: 'Website',
  ...extra,
});
const call = (as, method, path = '', body) =>
  request(method, `/crm/businesses${path}`, { body, cookie: cookies[as] });
async function create(as, extra) {
  const response = await call(as, 'POST', '', valid(extra));
  if (response.status === 201) trackBusiness(response.body.business.id);
  return response;
}

before(async () => {
  await startServer();
  users.admin = await createUser('admin');
  users.one = await createUser('employee');
  users.two = await createUser('employee');
  for (const key of Object.keys(users)) cookies[key] = (await login(users[key])).cookie;
});
after(cleanUp);

test('an employee creates a business, which is assigned to them', async () => {
  const response = await create('one', {
    registrationNumber: '',
    email: '',
    businessSize: '10-49',
    assignedEmployeeId: users.two.id,
  });
  assert.equal(response.status, 201);
  const saved = await Business.findByPk(response.body.business.id);
  assert.equal(saved.assignedEmployeeId, users.one.id);
  assert.equal(saved.registrationNumber, null);
  assert.equal(saved.businessSize, '10-49');
});

test('invalid business data is rejected per field', async () => {
  const response = await create('one', {
    name: ' ',
    email: 'x',
    phone: 'abc',
    status: 'Wrong',
    source: 'Wrong',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(Object.keys(response.body.fields).sort(), [
    'email',
    'name',
    'phone',
    'source',
    'status',
  ]);
});

test('a registration number can be used only once', async () => {
  const registrationNumber = `${tag}-R`;
  assert.equal((await create('one', { registrationNumber })).status, 201);
  const duplicate = await create('two', { registrationNumber });
  assert.equal(duplicate.status, 409);
  assert.ok(duplicate.body.fields.registrationNumber);
});

test('an employee cannot reach a colleague’s business in any way', async () => {
  const business = await createBusiness({ name: `${tag} Private`, assignedEmployeeId: users.two.id });
  const unassigned = await createBusiness({ name: `${tag} Private` });
  const contact = await Contact.create({ businessId: business.id, fullName: 'C' });
  const contactBody = { fullName: 'Hacked' };

  for (const { id } of [business, unassigned]) {
    assert.equal((await call('one', 'GET', `/${id}`)).status, 404);
    assert.equal((await call('one', 'PUT', `/${id}`, valid())).status, 404);
    assert.equal((await call('one', 'DELETE', `/${id}`)).status, 404);
    assert.equal((await call('one', 'POST', `/${id}/contacts`, contactBody)).status, 404);
  }
  const path = `/${business.id}/contacts/${contact.id}`;
  assert.equal((await call('one', 'PUT', path, contactBody)).status, 404);
  assert.equal((await call('one', 'DELETE', path)).status, 404);

  const own = await createBusiness({ assignedEmployeeId: users.one.id });
  const viaOwn = `/${own.id}/contacts/${contact.id}`;
  assert.equal((await call('one', 'PUT', viaOwn, contactBody)).status, 404);
  assert.equal((await call('one', 'DELETE', viaOwn)).status, 404);

  const list = await call('one', 'GET', `?search=${tag}%20Private&assignedEmployeeId=${users.two.id}`);
  assert.equal(list.body.total, 0);
  assert.equal((await contact.reload()).fullName, 'C');
  assert.equal((await business.reload()).name, `${tag} Private`);

  assert.equal((await call('two', 'GET', `/${business.id}`)).status, 200);
  assert.equal((await call('admin', 'GET', `/${unassigned.id}`)).status, 200);
});

test('search and filters work, alone and together', async () => {
  const base = { assignedEmployeeId: users.one.id };
  await createBusiness({
    ...base,
    name: `${tag} 100% Alfa`,
    registrationNumber: `${tag}-A`,
    sector: `${tag}-S1`,
    municipality: 'Pejë',
    status: 'Lead',
    source: 'Campaign',
  });
  await createBusiness({
    ...base,
    name: `${tag} Beta`,
    sector: `${tag}-S2`,
    municipality: 'Prizren',
    status: 'Inactive',
    source: 'Partner',
  });
  const names = async (query) => {
    const params = new URLSearchParams(query);
    const response = await call('one', 'GET', `?${params}`);
    assert.equal(response.status, 200);
    return response.body.items.map((item) => item.name);
  };
  const alfa = [`${tag} 100% Alfa`];
  assert.deepEqual(await names({ search: `${tag} 100% al` }), alfa);
  assert.deepEqual(await names({ search: `${tag}-A` }), alfa);
  assert.deepEqual(await names({ search: `${tag} 1_0` }), [], '_ is not a wildcard');
  assert.deepEqual(await names({ sector: `${tag}-S1` }), alfa);
  assert.deepEqual(await names({ search: tag, municipality: 'Pejë' }), alfa);
  assert.deepEqual(await names({ search: tag, status: 'Lead' }), alfa);
  assert.deepEqual(await names({ search: tag, source: 'Campaign' }), alfa);
  assert.deepEqual(await names({ search: `${tag} 100`, status: 'Inactive' }), []);
  assert.equal((await call('one', 'GET', '?status=Wrong')).status, 400);

  const options = await call('one', 'GET', '/options');
  assert.ok(options.body.sectors.includes(`${tag}-S1`));
  assert.deepEqual(options.body.employees, []);
  assert.ok(!(await call('two', 'GET', '/options')).body.sectors.includes(`${tag}-S1`));
});

test('long lists are split into pages', async () => {
  for (let i = 0; i < 21; i += 1) await createBusiness({ name: `${tag} Page ${i}` });
  const first = await call('admin', 'GET', `?search=${tag}%20Page`);
  const second = await call('admin', 'GET', `?search=${tag}%20Page&page=2`);
  assert.deepEqual([first.body.total, first.body.pageCount], [21, 2]);
  assert.deepEqual([first.body.items.length, second.body.items.length], [20, 1]);
});

test('editing changes the status and is logged, without a duplicate', async () => {
  const { body } = await create('one', { status: 'Lead' });
  const { id } = body.business;
  const response = await call('one', 'PUT', `/${id}`, valid({ status: 'Active Client', phone: '+383 44 000 000' }));
  assert.equal(response.status, 200);
  const saved = await Business.findByPk(id);
  assert.deepEqual([saved.status, saved.phone], ['Active Client', '+383 44 000 000']);
  assert.equal(saved.assignedEmployeeId, users.one.id, 'employees cannot change the assignment');
  const log = await AuditLog.findOne({ where: { entityId: id, action: 'business_status_changed' } });
  assert.equal(log.description, 'Status: Lead -> Active Client');
});

test('only an admin reassigns, only to active employees, and the lead follows', async () => {
  const business = await createBusiness({ assignedEmployeeId: users.one.id });
  const lead = await Lead.create({ businessId: business.id, assignedEmployeeId: users.one.id });
  const assign = async (as, assignedEmployeeId) =>
    (await call(as, 'PUT', `/${business.id}`, valid({ assignedEmployeeId }))).status;

  await assign('one', users.two.id);
  assert.equal((await business.reload()).assignedEmployeeId, users.one.id);

  const inactive = await createUser('employee', { isActive: false });
  assert.equal(await assign('admin', inactive.id), 400);
  assert.equal(await assign('admin', users.admin.id), 400);

  assert.equal(await assign('admin', users.two.id), 200);
  assert.equal((await lead.reload()).assignedEmployeeId, users.two.id);
  assert.equal((await call('one', 'GET', `/${business.id}`)).status, 404);

  await users.two.update({ isActive: false });
  assert.equal(await assign('admin', users.two.id), 200);
  await users.two.update({ isActive: true });
});

test('a business is deleted with its contacts, but never with history', async () => {
  const empty = await createBusiness({ assignedEmployeeId: users.one.id });
  await Contact.create({ businessId: empty.id, fullName: 'C' });
  assert.equal((await call('one', 'DELETE', `/${empty.id}`)).status, 204);
  assert.equal(await Business.count({ where: { id: empty.id } }), 0);
  assert.equal(await Contact.count({ where: { businessId: empty.id } }), 0);

  const common = { createdById: users.one.id, assignedUserId: users.one.id };
  const withTask = await createBusiness({ assignedEmployeeId: users.one.id });
  await Task.create({ ...common, businessId: withTask.id, title: 'T', dueDate: new Date() });
  const withActivity = await createBusiness({ assignedEmployeeId: users.one.id });
  await Activity.create({
    businessId: withActivity.id,
    userId: users.one.id,
    type: 'Note',
    description: 'N',
    activityDate: new Date(),
  });
  for (const { id } of [withTask, withActivity]) {
    await Contact.create({ businessId: id, fullName: 'C' });
    const response = await call('one', 'DELETE', `/${id}`);
    assert.deepEqual([response.status, response.body.code], [409, 'BUSINESS_HAS_RECORDS']);
    assert.equal(await Contact.count({ where: { businessId: id } }), 1);
  }
});

test('contacts can be added, viewed, edited and deleted', async () => {
  const { id } = await createBusiness({ assignedEmployeeId: users.one.id });
  const added = await call('one', 'POST', `/${id}/contacts`, {
    fullName: 'Ana Test',
    position: 'CEO',
    phone: '+383 44 111 111',
    email: 'ana@test.example',
    notes: 'N',
  });
  assert.equal(added.status, 201);
  const path = `/${id}/contacts/${added.body.contact.id}`;
  const shown = async () => (await call('one', 'GET', `/${id}`)).body.business.contacts;
  assert.equal((await shown())[0].position, 'CEO');

  assert.equal((await call('one', 'PUT', path, { fullName: 'Ana Re' })).status, 200);
  assert.deepEqual([(await shown())[0].fullName, (await shown())[0].position], ['Ana Re', null]);

  const invalid = await call('one', 'POST', `/${id}/contacts`, { fullName: '', email: 'x' });
  assert.deepEqual(Object.keys(invalid.body.fields).sort(), ['email', 'fullName']);

  assert.equal((await call('one', 'DELETE', path)).status, 204);
  assert.deepEqual(await shown(), []);
});

test('malformed ids answer 404', async () => {
  for (const id of ['abc', '0', '-1', '1.5', '99999999999']) {
    assert.equal((await call('admin', 'GET', `/${id}`)).status, 404, id);
  }
});
