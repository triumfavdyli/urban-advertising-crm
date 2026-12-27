import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Activity, AuditLog, Business, Contact, Lead, Task } from '../models/index.js';
import { cleanUp, createBusiness, createUser, login, request, startServer } from './helpers.js';

const HOUR = 60 * 60 * 1000;
const tag = `T${Date.now()}`;
const at = (hours) => new Date(Date.now() + hours * HOUR).toISOString();
const users = {};
const cookies = {};
let mine;
let theirs;
let myContact;
let theirContact;

const call = (as, method, path, body) =>
  request(method, `/crm${path}`, { body, cookie: cookies[as] });
const businessOf = (user, values) =>
  createBusiness({ name: `${tag} B`, assignedEmployeeId: user?.id ?? null, ...values });

const lead = (business, extra) => ({
  businessId: business.id,
  title: `${tag} Lead`,
  status: 'New',
  ...extra,
});
const activity = (business, extra) => ({
  businessId: business.id,
  type: 'Call',
  title: `${tag} Activity`,
  description: 'D',
  activityDate: at(-1),
  ...extra,
});
const task = (extra) => ({
  title: `${tag} Task`,
  dueDate: at(24),
  priority: 'Medium',
  status: 'Pending',
  ...extra,
});

before(async () => {
  await startServer();
  users.admin = await createUser('admin');
  users.one = await createUser('employee');
  users.two = await createUser('employee');
  for (const key of Object.keys(users)) cookies[key] = (await login(users[key])).cookie;
  mine = await businessOf(users.one);
  theirs = await businessOf(users.two);
  myContact = await Contact.create({ businessId: mine.id, fullName: 'Mine' });
  theirContact = await Contact.create({ businessId: theirs.id, fullName: 'Theirs' });
});
after(cleanUp);

test('a lead is created with all fields, and a Prospect becomes a Lead', async () => {
  const response = await call('one', 'POST', '/leads', {
    ...lead(mine),
    contactId: myContact.id,
    description: 'D',
    source: 'Campaign',
    estimatedValue: 1250.5,
    notes: 'N',
    assignedEmployeeId: users.two.id,
  });
  assert.equal(response.status, 201);
  const saved = await Lead.findByPk(response.body.id);
  assert.equal(saved.estimatedValue, '1250.50');
  assert.equal(saved.contactId, myContact.id);
  assert.equal(saved.assignedEmployeeId, users.one.id);
  assert.equal((await mine.reload()).status, 'Lead');

  const second = await call('one', 'POST', '/leads', lead(mine));
  assert.deepEqual([second.status, second.body.code], [409, 'LEAD_EXISTS']);
});

test('invalid lead data is rejected per field', async () => {
  const business = await businessOf(users.one);
  const bad = await call('one', 'POST', '/leads', {
    ...lead(business),
    title: '',
    status: 'X',
    source: 'X',
    estimatedValue: -1,
  });
  assert.deepEqual(Object.keys(bad.body.fields).sort(), [
    'estimatedValue',
    'source',
    'status',
    'title',
  ]);
  const contact = await call('one', 'POST', '/leads', lead(business, { contactId: theirContact.id }));
  assert.ok(contact.body.fields.contactId, 'contact of another business');
  const unassigned = await call('admin', 'POST', '/leads', lead(await businessOf(null)));
  assert.ok(unassigned.body.fields.assignedEmployeeId);
});

test('winning a lead makes the same business an Active Client', async () => {
  const business = await businessOf(users.one, { name: `${tag} Winner` });
  const { body } = await call('one', 'POST', '/leads', lead(business));
  for (const status of ['Contacted', 'Interested', 'Negotiation']) {
    assert.equal((await call('one', 'PATCH', `/leads/${body.id}/status`, { status })).status, 200);
    assert.equal((await Lead.findByPk(body.id)).status, status);
    assert.equal((await business.reload()).status, 'Lead');
  }
  await call('one', 'PATCH', `/leads/${body.id}/status`, { status: 'Won' });
  assert.equal((await business.reload()).status, 'Active Client');
  assert.equal(await Business.count({ where: { name: `${tag} Winner` } }), 1);
  assert.equal(
    await AuditLog.count({ where: { entityType: 'lead', entityId: body.id, action: 'lead_status_changed' } }),
    4
  );
  const wrong = await call('one', 'PATCH', `/leads/${body.id}/status`, { status: 'X' });
  assert.equal(wrong.status, 400);
});

test('a lead is edited, reassigned only by an admin, and deleted', async () => {
  const business = await businessOf(users.one);
  const { body } = await call('one', 'POST', '/leads', lead(business));
  const path = `/leads/${body.id}`;
  const edit = { ...lead(business), title: 'Edited', assignedEmployeeId: users.two.id };

  assert.equal((await call('one', 'PUT', path, { ...edit, businessId: theirs.id })).status, 200);
  let saved = await Lead.findByPk(body.id);
  assert.deepEqual(
    [saved.title, saved.businessId, saved.assignedEmployeeId],
    ['Edited', business.id, users.one.id]
  );
  await call('admin', 'PUT', path, edit);
  saved = await saved.reload();
  assert.equal(saved.assignedEmployeeId, users.two.id);
  assert.equal((await call('admin', 'PUT', path, { ...edit, assignedEmployeeId: users.admin.id })).status, 400);

  assert.equal((await call('one', 'DELETE', path)).status, 204);
  assert.equal(await Lead.count({ where: { id: body.id } }), 0);
  assert.equal(await Business.count({ where: { id: business.id } }), 1);
});

test('leads can be searched and filtered', async () => {
  const business = await businessOf(users.one, { name: `${tag} Findme` });
  await call('one', 'POST', '/leads', lead(business, { title: `${tag} Special`, source: 'Website', status: 'Interested' }));
  const total = async (as, query) => (await call(as, 'GET', `/leads?${new URLSearchParams(query)}`)).body.total;
  assert.equal(await total('one', { search: `${tag} Special` }), 1);
  assert.equal(await total('one', { search: `${tag} Findme` }), 1);
  assert.equal(await total('one', { search: `${tag} Special`, status: 'Interested', source: 'Website' }), 1);
  assert.equal(await total('one', { search: `${tag} Special`, status: 'New' }), 0);
  assert.equal(await total('one', { search: `${tag} Special`, source: 'Partner' }), 0);
  assert.equal(await total('admin', { search: `${tag} Special`, assignedEmployeeId: users.one.id }), 1);
  assert.equal(await total('admin', { search: `${tag} Special`, assignedEmployeeId: users.two.id }), 0);
});

test('activities form a business and contact history, newest first', async () => {
  const business = await businessOf(users.one);
  const contact = await Contact.create({ businessId: business.id, fullName: 'C' });
  for (const [title, hours, contactId] of [['old', -9, null], ['new', -1, contact.id], ['middle', -5, contact.id]]) {
    const response = await call('one', 'POST', '/activities', activity(business, {
      title,
      contactId,
      activityDate: at(hours),
      outcome: 'O',
      userId: users.two.id,
    }));
    assert.equal(response.status, 201);
  }
  const titles = async (query) =>
    (await call('one', 'GET', `/activities?${query}`)).body.items.map((item) => item.title);
  assert.deepEqual(await titles(`businessId=${business.id}`), ['new', 'middle', 'old']);
  assert.deepEqual(await titles(`contactId=${contact.id}`), ['new', 'middle']);

  const details = (await call('one', 'GET', `/businesses/${business.id}`)).body.business.activities;
  assert.deepEqual(details.map((item) => item.title), ['new', 'middle', 'old']);
  assert.equal(details[0].user.id, users.one.id);

  const path = `/activities/${details[0].id}`;
  await call('one', 'PUT', path, activity(theirs, { title: 'edited', type: 'Meeting' }));
  const saved = await Activity.findByPk(details[0].id);
  assert.deepEqual([saved.title, saved.type, saved.businessId], ['edited', 'Meeting', business.id]);
  assert.equal((await call('one', 'DELETE', path)).status, 204);

  await call('one', 'DELETE', `/businesses/${business.id}/contacts/${contact.id}`);
  assert.deepEqual(await titles(`businessId=${business.id}`), ['middle', 'old']);

  const bad = await call('one', 'POST', '/activities', activity(business, { title: '', description: '', type: 'X', activityDate: 'x' }));
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['activityDate', 'description', 'title', 'type']);
});

test('tasks are created, edited, completed and deleted', async () => {
  const { body, status } = await call('one', 'POST', '/tasks', task({
    businessId: mine.id,
    contactId: myContact.id,
    assignedUserId: users.two.id,
    priority: 'High',
  }));
  assert.equal(status, 201);
  const saved = await Task.findByPk(body.id);
  assert.deepEqual(
    [saved.assignedUserId, saved.createdById, saved.contactId, saved.priority],
    [users.one.id, users.one.id, myContact.id, 'High']
  );
  const path = `/tasks/${body.id}`;
  await call('one', 'PATCH', `${path}/status`, { status: 'Completed' });
  assert.equal((await saved.reload()).status, 'Completed');

  await call('one', 'PUT', path, task({ title: 'Edited', status: 'In Progress' }));
  await saved.reload();
  assert.deepEqual([saved.title, saved.businessId, saved.contactId], ['Edited', null, null]);
  await call('admin', 'PUT', path, task({ assignedUserId: users.two.id }));
  assert.equal((await saved.reload()).assignedUserId, users.two.id);
  assert.equal((await call('admin', 'DELETE', path)).status, 204);

  assert.ok((await call('admin', 'POST', '/tasks', task())).body.fields.assignedUserId);
  assert.ok((await call('one', 'POST', '/tasks', task({ contactId: myContact.id }))).body.fields.contactId);
});

test('tasks can be filtered, and overdue ones are marked', async () => {
  const name = `${tag} Filter`;
  const add = (extra) => call('one', 'POST', '/tasks', task(extra));
  await add({ title: `${name} late`, dueDate: at(-2), priority: 'High' });
  await add({ title: `${name} late done`, dueDate: at(-3), status: 'Completed' });
  await add({ title: `${name} soon`, dueDate: at(2), priority: 'Low' });
  await add({ title: `${name} far`, dueDate: at(500), status: 'In Progress' });
  const titles = async (query) => {
    const { body } = await call('one', 'GET', `/tasks?${new URLSearchParams({ search: name, ...query })}`);
    return body.items.map((item) => item.title.replace(`${name} `, '') + (item.overdue ? '!' : ''));
  };
  assert.deepEqual(await titles({}), ['late!', 'soon', 'far', 'late done']);
  assert.deepEqual(await titles({ overdue: 'true' }), ['late!']);
  assert.deepEqual(await titles({ status: 'In Progress' }), ['far']);
  assert.deepEqual(await titles({ priority: 'Low' }), ['soon']);
  assert.deepEqual(await titles({ dueFrom: at(0), dueTo: at(24) }), ['soon']);
  assert.deepEqual(await titles({ assignedUserId: users.two.id }), []);
});

test('an employee cannot reach a colleague’s records or businesses', async () => {
  const records = {
    leads: [await Lead.create({ businessId: theirs.id, title: `${tag} Secret`, assignedEmployeeId: users.two.id }), lead(theirs)],
    activities: [await Activity.create({ ...activity(theirs, { title: `${tag} Secret` }), userId: users.two.id }), activity(theirs)],
    tasks: [await Task.create({ ...task({ title: `${tag} Secret` }), businessId: theirs.id, assignedUserId: users.two.id, createdById: users.two.id }), task()],
  };
  for (const [type, [record, body]] of Object.entries(records)) {
    const path = `/${type}/${record.id}`;
    assert.equal((await call('one', 'PUT', path, body)).status, 404, type);
    assert.equal((await call('one', 'DELETE', path)).status, 404, type);
    if (type !== 'activities') {
      const status = type === 'leads' ? 'Won' : 'Completed';
      assert.equal((await call('one', 'PATCH', `${path}/status`, { status })).status, 404, type);
    }
    const query = `/${type}?search=${tag}%20Secret`;
    assert.equal((await call('one', 'GET', query)).body.total, 0, type);
    assert.equal((await call('two', 'GET', query)).body.total, 1, type);
    assert.equal((await call('admin', 'GET', query)).body.total, 1, type);
    assert.equal((await record.reload()).title, `${tag} Secret`, type);
    const create = await call('one', 'POST', `/${type}`, { ...body, businessId: theirs.id });
    assert.ok(create.body.fields.businessId, type);
  }
  assert.equal((await call('one', 'GET', `/activities?businessId=${theirs.id}`)).body.total, 0);
  const options = (await call('one', 'GET', '/form-options')).body;
  assert.ok(!options.businesses.some((business) => business.id === theirs.id));
  assert.deepEqual(options.employees, []);
});

test('records on an own business are visible even when assigned to a colleague', async () => {
  const business = await businessOf(users.one);
  const shared = await Lead.create({ businessId: business.id, title: `${tag} Shared`, assignedEmployeeId: users.two.id });
  for (const as of ['one', 'two']) {
    assert.equal((await call(as, 'GET', `/leads?search=${tag}%20Shared`)).body.total, 1, as);
  }
  assert.equal((await call('two', 'POST', '/activities', activity(business))).status, 201);
  assert.equal((await call('two', 'GET', `/businesses/${business.id}`)).status, 404);
  assert.equal((await call('two', 'PATCH', `/leads/${shared.id}/status`, { status: 'Lost' })).status, 200);
});
