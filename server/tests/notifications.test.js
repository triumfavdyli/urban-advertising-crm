import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ClientProfile, Grant, Notification, Task } from '../models/index.js';
import { cleanUp, createBusiness, createUser, login, request, startServer, trackGrant } from './helpers.js';

const users = {};
const cookies = {};
const ids = () => Object.values(users).map(({ id }) => id);
let business;
let grant;
const as = (who, method, path, body) => request(method, path, { body, cookie: cookies[who] });
const done = async (response, status = 200) => {
  const answer = await response;
  assert.equal(answer.status, status, answer.text);
  return answer.body;
};
async function received() {
  const rows = await Notification.findAll({ where: { userId: ids() }, order: ['id'] });
  await Notification.destroy({ where: { id: rows.map(({ id }) => id) } });
  return rows.map(({ userId, title, message }) => {
    const who = Object.keys(users).find((key) => users[key].id === userId);
    return `${who}: ${title}: ${message}`;
  });
}

before(async () => {
  await startServer();
  const roles = { admin: 'admin', one: 'employee', two: 'employee', client: 'client', partner: 'partner' };
  for (const [key, role] of Object.entries(roles)) {
    users[key] = await createUser(role);
    cookies[key] = (await login(users[key])).cookie;
  }
  business = await createBusiness({ name: 'Firma “X”', status: 'Active Client', assignedEmployeeId: users.one.id });
  await ClientProfile.create({ userId: users.client.id, businessId: business.id });
  grant = await Grant.create({ title: 'G', institution: 'I', deadline: '2099-01-01', status: 'Open' });
  trackGrant(grant.id);
});
beforeEach(received);
after(cleanUp);

const application = () => ({
  grantId: grant.id,
  contactName: 'Kontakt',
  contactEmail: 'k@test.example',
  contactPhone: '044 111 222',
  reason: 'R',
  projectDescription: 'P',
  requestedAmount: 10,
});

test('the responsible employee learns about an application and its client about the status', async () => {
  const { id } = await done(as('client', 'POST', '/client/applications', application()), 201);
  const text = 'one: Aplikim i ri nga klienti: Biznesi “Firma “X”” aplikoi për grantin “G”.';
  assert.deepEqual(await received(), [text]);
  await done(as('client', 'POST', '/client/applications', application()), 409);
  assert.deepEqual(await received(), []);

  const change = { businessId: business.id, grantId: grant.id, status: 'In Progress' };
  await done(as('one', 'PUT', `/crm/applications/${id}`, change));
  await done(as('one', 'PUT', `/crm/applications/${id}`, change));
  assert.deepEqual(await received(), ['client: Aplikimi u përditësua: Granti “G”: statusi “Në progres”.']);
});

test('the responsible employee learns about a request and its client about the status', async () => {
  const request = { subject: 'Logo', description: 'D', requestType: 'Marketing' };
  const { id } = await done(as('client', 'POST', '/client/service-requests', request), 201);
  const text = 'one: Kërkesë e re nga klienti: Biznesi “Firma “X”” dërgoi kërkesën “Logo”.';
  assert.deepEqual(await received(), [text]);
  const path = `/crm/service-requests/${id}/status`;
  await done(as('one', 'PATCH', path, { status: 'Resolved' }));
  await done(as('one', 'PATCH', path, { status: 'Resolved' }));
  assert.deepEqual(await received(), ['client: Kërkesa u përditësua: Kërkesa “Logo”: statusi “E përfunduar”.']);
});

test('admins are told when no active employee is responsible', async () => {
  const request = { subject: 'Pa punonjës', description: 'D', requestType: 'Marketing' };
  const text = 'admin: Kërkesë e re nga klienti: Biznesi “Firma “X”” dërgoi kërkesën “Pa punonjës”.';
  try {
    await business.update({ assignedEmployeeId: null });
    await done(as('client', 'POST', '/client/service-requests', request), 201);
    assert.deepEqual(await received(), [text]);
    await business.update({ assignedEmployeeId: users.one.id });
    await users.one.update({ isActive: false });
    await done(as('client', 'POST', '/client/service-requests', request), 201);
    assert.deepEqual(await received(), [text]);
  } finally {
    await users.one.update({ isActive: true });
    await business.update({ assignedEmployeeId: users.one.id });
    await Notification.destroy({ where: { title: 'Kërkesë e re nga klienti', message: text.slice(text.indexOf('Biznesi')) } });
  }
});

test('tasks: assigned, changed and finished', async () => {
  const task = {
    title: 'T',
    dueDate: '2099-01-01T10:00:00.000Z',
    priority: 'Low',
    status: 'Pending',
    assignedUserId: users.one.id,
  };
  const { id } = await done(as('admin', 'POST', '/crm/tasks', task), 201);
  assert.deepEqual(await received(), ['one: Detyrë e re: Të është caktuar detyra “T”.']);
  const save = (who, changes) => done(as(who, 'PUT', `/crm/tasks/${id}`, { ...task, ...changes }));
  const status = (who, value) => done(as(who, 'PATCH', `/crm/tasks/${id}/status`, { status: value }));

  await save('admin');
  assert.deepEqual(await received(), []);
  await save('admin', { priority: 'High', dueDate: '2099-02-01T10:00:00.000Z' });
  assert.deepEqual(await received(), ['one: Detyra u përditësua: Detyra “T” u ndryshua: afati, prioriteti.']);
  await save('one', { description: 'mine' });
  assert.deepEqual(await received(), []);
  await status('admin', 'In Progress');
  assert.deepEqual(await received(), ['one: Detyra u përditësua: Detyra “T”: statusi “Në progres”.']);

  await status('one', 'Completed');
  await status('one', 'Completed');
  assert.deepEqual(await received(), ['admin: Detyra u përditësua: Detyra “T”: statusi “E përfunduar”.']);

  await save('admin', { assignedUserId: users.two.id, status: 'Completed', description: 'mine' });
  assert.deepEqual(await received(), ['two: Detyrë e re: Të është caktuar detyra “T”.']);
  await Promise.all([status('admin', 'Pending'), status('admin', 'Pending')]);
  assert.equal((await received()).length, 1);

  await done(as('one', 'POST', '/crm/tasks', { ...task, title: 'Own' }), 201);
  assert.deepEqual(await received(), []);
  assert.equal(await Task.count({ where: { id } }), 1);
});

test('staff read and mark only their own notifications', async () => {
  const make = (who, title) => Notification.create({ userId: users[who].id, title, message: 'M' });
  const [mine, second, foreign] = [await make('one', 'A'), await make('one', 'B'), await make('two', 'C')];
  const list = await done(as('one', 'GET', '/crm/notifications'));
  assert.deepEqual(list.items.map(({ id }) => id), [second.id, mine.id]);
  assert.deepEqual(await done(as('one', 'GET', '/crm/notifications/unread')), { unread: 2 });
  await done(as('one', 'PATCH', `/crm/notifications/${foreign.id}/read`), 404);
  await done(as('one', 'PATCH', `/crm/notifications/${mine.id}/read`));
  assert.equal((await done(as('one', 'GET', '/crm/notifications?isRead=false'))).total, 1);
  await done(as('one', 'POST', '/crm/notifications/read'), 204);
  assert.deepEqual(await done(as('one', 'GET', '/crm/notifications/unread')), { unread: 0 });
  assert.equal((await foreign.reload()).isRead, false);
  for (const [who, status] of [['client', 403], ['partner', 403], ['nobody', 401]]) {
    for (const path of ['', '/unread']) await done(as(who, 'GET', `/crm/notifications${path}`), status);
    await done(as(who, 'POST', '/crm/notifications/read'), status);
  }
});

test('a notification names its record, and access is still checked when it is opened', async () => {
  const last = async (who) => {
    const { items } = await done(as(who, 'GET', `/${who === 'client' ? 'client' : 'crm'}/notifications`));
    return [items[0].entityType, items[0].entityId];
  };
  const values = { title: 'Same', dueDate: '2099-01-01T10:00:00.000Z', priority: 'Low', status: 'Pending' };
  const create = (who) =>
    done(as('admin', 'POST', '/crm/tasks', { ...values, assignedUserId: users[who].id }), 201);
  const first = await create('one');
  const second = await create('one');
  assert.deepEqual(await last('one'), ['task', second.id]);
  await done(as('one', 'PATCH', `/crm/tasks/${first.id}/status`, { status: 'Completed' }));
  assert.deepEqual(await last('admin'), ['task', first.id]);

  const open = async (who, id) =>
    (await done(as(who, 'GET', `/crm/tasks?id=${id}`))).items.map((task) => task.id);
  assert.deepEqual(await open('one', first.id), [first.id]);
  assert.deepEqual(await open('two', first.id), []);
  await done(as('one', 'GET', '/crm/tasks?id=x'), 400);
  await done(as('client', 'GET', `/crm/tasks?id=${first.id}`), 403);

  await done(as('admin', 'PUT', `/crm/tasks/${second.id}`, { ...values, assignedUserId: users.two.id }));
  assert.deepEqual(await last('two'), ['task', second.id]);
  assert.deepEqual(await open('one', second.id), []);
  await done(as('admin', 'DELETE', `/crm/tasks/${second.id}`), 204);
  assert.deepEqual(await open('two', second.id), []);

  const request = { subject: 'R', description: 'D', requestType: 'Marketing' };
  const { id } = await done(as('client', 'POST', '/client/service-requests', request), 201);
  assert.deepEqual(await last('one'), ['service_request', id]);
  await done(as('one', 'GET', `/crm/service-requests/${id}`));
  await done(as('two', 'GET', `/crm/service-requests/${id}`), 404);
  await done(as('one', 'PATCH', `/crm/service-requests/${id}/status`, { status: 'Resolved' }));
  assert.deepEqual(await last('client'), ['service_request', id]);
});
