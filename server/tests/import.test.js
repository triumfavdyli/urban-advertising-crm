import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { AuditLog, Business } from '../models/index.js';
import { cleanUp, createBusiness, createUser, login, request, startServer, trackBusiness } from './helpers.js';

const tag = `T${Date.now()}`;
const users = {};
const cookies = {};
const send = (who, body, step = '') =>
  request('POST', `/crm/businesses/import${step}`, { body, cookie: cookies[who] });
const preview = (who, rows, extra) => send(who, { rows, ...extra }, '/preview');
const row = (name, values) => ({
  name: `${tag} ${name}`,
  sector: 'Tregti',
  municipality: 'Pejë',
  status: 'Prospect',
  source: 'Other',
  ...values,
});
const results = ({ body }) => body.rows.map(({ result }) => result);
const stored = async () => {
  const found = await Business.findAll({ order: ['id'] });
  const mine = found.filter(({ name }) => name.startsWith(tag));
  mine.forEach(({ id }) => trackBusiness(id));
  return mine;
};

before(async () => {
  await startServer();
  const roles = { admin: 'admin', one: 'employee', two: 'employee', client: 'client', partner: 'partner' };
  for (const [key, role] of Object.entries(roles)) {
    users[key] = await createUser(role);
    cookies[key] = (await login(users[key])).cookie;
  }
  await createBusiness({ name: 'Existing', registrationNumber: `${tag}-Ex`, notes: 'KEEP', assignedEmployeeId: users.two.id });
});
after(cleanUp);

test('only admins and employees can import', async () => {
  for (const [who, status] of [['client', 403], ['partner', 403], ['nobody', 401]]) {
    assert.equal((await preview(who, [row('X')])).status, status);
    assert.equal((await send(who, { rows: [row('X')] })).status, status);
  }
  assert.equal((await stored()).length, 0);
});

test('the preview checks every row and stores nothing', async () => {
  const response = await preview('one', [
    row('ready', { registrationNumber: `${tag}-1`, email: 'A@Firma.example', phone: '+383 44 111 222' }),
    row('taken', { registrationNumber: ` ${tag.toLowerCase()}-EX ` }),
    row('twice', { registrationNumber: `${tag}-1` }),
    row('no number'),
    row('bad', { email: 'x', phone: 'abc', status: 'Unknown', sector: ' ' }),
    { notes: 'only this' },
    row('number', { registrationNumber: 5 }),
  ]);
  assert.equal(response.status, 200, response.text);
  assert.deepEqual(results(response), [
    'ready', 'duplicate', 'duplicate', 'ready', 'invalid', 'invalid', 'invalid',
  ]);
  const { rows } = response.body;
  assert.deepEqual(rows[4].fields.sort(), ['email', 'phone', 'sector', 'status']);
  assert.deepEqual(rows[5].fields.sort(), ['municipality', 'name', 'sector', 'source', 'status']);
  assert.deepEqual(rows[1], { result: 'duplicate' });
  assert.equal((await stored()).length, 0);
});

test('an import stores the valid rows and leaves existing businesses alone', async () => {
  const rows = [
    row('A', { registrationNumber: `${tag}-A`, businessSize: '1-9', id: 1, assignedEmployeeId: users.two.id }),
    row('Existing', { registrationNumber: `${tag}-EX`, notes: 'OVERWRITE' }),
    row('bad', { source: 'Nope' }),
    row('B'),
  ];
  const response = await send('one', { rows });
  assert.equal(response.status, 200, response.text);
  assert.deepEqual(results(response), ['imported', 'duplicate', 'invalid', 'imported']);

  const mine = await stored();
  assert.deepEqual(mine.map(({ name }) => name), [`${tag} A`, `${tag} B`]);
  assert.ok(mine.every(({ assignedEmployeeId }) => assignedEmployeeId === users.one.id));
  assert.equal(mine[1].registrationNumber, null);
  const existing = await Business.findOne({ where: { registrationNumber: `${tag}-Ex` } });
  assert.deepEqual([existing.name, existing.notes], ['Existing', 'KEEP']);
  const logged = await AuditLog.count({ where: { userId: users.one.id, action: 'business_created' } });
  assert.equal(logged, 2);

  assert.deepEqual(results(await preview('one', rows.slice(0, 2))), ['duplicate', 'duplicate']);
});

test('admins choose the responsible employee', async () => {
  const rows = [row('C', { assignedEmployeeId: users.two.id }), row('D')];
  assert.deepEqual(results(await send('admin', { rows })), ['imported', 'imported']);
  const mine = await stored();
  const assigned = Object.fromEntries(mine.map((item) => [item.name.at(-1), item.assignedEmployeeId]));
  assert.equal(assigned.C, users.two.id);
  assert.equal(assigned.D, null);
  const wrong = [users.client.id, 'Somebody'].map((id) => row('E', { assignedEmployeeId: id }));
  for (const step of ['/preview', '']) {
    const { body } = await send('admin', { rows: wrong }, step);
    assert.deepEqual(body.rows[0], { result: 'invalid', fields: ['assignedEmployeeId'] });
    assert.deepEqual(body.rows[1], { result: 'invalid', fields: ['assignedEmployeeId'] });
  }
});

test('two imports at the same time never store a number twice', async () => {
  const rows = [row('Same', { registrationNumber: `${tag}-S` })];
  const answers = await Promise.all([send('one', { rows }), send('two', { rows })]);
  assert.deepEqual(answers.map((answer) => answer.status), [200, 200]);
  assert.deepEqual(answers.flatMap(results).sort(), ['duplicate', 'imported']);
  assert.equal((await stored()).filter(({ name }) => name.endsWith('Same')).length, 1);
});

test('the number of rows is limited, and a full file fits', async () => {
  assert.equal((await preview('one', [])).status, 400);
  assert.equal((await send('one', { rows: 'x' })).status, 400);
  const many = Array.from({ length: 1000 }, (_, i) => row(`N${i}`, { notes: 'x'.repeat(300) }));
  const full = await preview('one', many);
  assert.equal(full.status, 200, full.text.slice(0, 200));
  assert.equal(full.body.rows.length, 1000);
  assert.equal((await preview('one', [...many, row('more')])).status, 400);
  const large = await request('POST', '/crm/businesses', {
    body: row('L', { notes: 'x'.repeat(200000) }),
    cookie: cookies.one,
  });
  assert.equal(large.status, 413);
});
