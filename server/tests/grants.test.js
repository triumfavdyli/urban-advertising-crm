import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { AuditLog, Grant, GrantApplication, Project } from '../models/index.js';
import { today } from '../utils/dates.js';
import {
  cleanUp,
  createBusiness,
  createUser,
  login,
  request,
  startServer,
  trackGrant,
} from './helpers.js';

const tag = `T${Date.now()}`;
const users = {};
const cookies = {};
let mine;
let theirs;

const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const call = (as, method, path, body) =>
  request(method, `/crm${path}`, { body, cookie: cookies[as] });
const query = (as, path, params) => call(as, 'GET', `${path}?${new URLSearchParams(params)}`);

const grantBody = (extra) => ({
  title: `${tag} Grant`,
  institution: `${tag} Inst`,
  deadline: day(30),
  status: 'Open',
  ...extra,
});
async function createGrant(extra) {
  const response = await call('one', 'POST', '/grants', grantBody(extra));
  if (response.status === 201) trackGrant(response.body.id);
  return response;
}
const projectBody = (business, extra) => ({
  businessId: business.id,
  name: `${tag} Project`,
  status: 'Planned',
  progress: 0,
  ...extra,
});

before(async () => {
  await startServer();
  users.admin = await createUser('admin');
  users.one = await createUser('employee');
  users.two = await createUser('employee');
  for (const key of Object.keys(users)) cookies[key] = (await login(users[key])).cookie;
  const active = { status: 'Active Client' };
  mine = await createBusiness({ ...active, name: `${tag} Mine`, assignedEmployeeId: users.one.id });
  theirs = await createBusiness({ ...active, name: `${tag} Theirs`, assignedEmployeeId: users.two.id });
});
after(cleanUp);

test('a grant is created, viewed, edited and deleted', async () => {
  const { status, body } = await createGrant({
    amount: 25000.5,
    description: 'D',
    eligibilityCriteria: 'E',
    eligibleSectors: ' Bujqësi, Turizëm ,,Bujqësi',
    sourceUrl: 'https://example.com/x',
  });
  assert.equal(status, 201);
  const path = `/grants/${body.id}`;
  const shown = (await call('two', 'GET', path)).body;
  assert.equal(shown.amount, '25000.50');
  assert.equal(shown.eligibleSectors, 'Bujqësi,Turizëm');
  assert.equal(shown.expired, false);

  assert.equal((await call('one', 'PUT', path, grantBody({ status: 'Closed' }))).status, 200);
  assert.equal((await Grant.findByPk(body.id)).status, 'Closed');
  assert.equal((await call('admin', 'DELETE', path)).status, 204);
  assert.equal((await call('one', 'GET', path)).status, 404);
});

test('invalid grant data is rejected per field', async () => {
  const response = await createGrant({
    title: '',
    institution: '',
    amount: -1,
    deadline: '2026-02-31',
    sourceUrl: 'javascript:alert(1)',
    status: 'X',
  });
  assert.deepEqual(Object.keys(response.body.fields).sort(), [
    'amount',
    'deadline',
    'institution',
    'sourceUrl',
    'status',
    'title',
  ]);
});

test('grants are searched, filtered, and ordered with expired ones marked', async () => {
  const name = `${tag} F`;
  const institution = `${tag} Filter`;
  await createGrant({ title: `${name} later`, institution, deadline: day(20), eligibleSectors: 'IT' });
  await createGrant({ title: `${name} today`, institution, deadline: today() });
  await createGrant({ title: `${name} expired`, institution, deadline: day(-2), eligibleSectors: 'IT,Turizëm' });
  await createGrant({ title: `${name} closed`, institution, status: 'Closed', eligibleSectors: 'Bujqësi' });
  const titles = async (params) =>
    (await query('one', '/grants', params)).body.items.map(
      (grant) => grant.title.replace(`${name} `, '') + (grant.expired ? '!' : '')
    );
  assert.deepEqual(await titles({ institution }), ['today', 'later', 'expired!', 'closed']);
  assert.deepEqual(await titles({ search: `${name} lat` }), ['later']);
  assert.deepEqual(await titles({ search: institution, status: 'Closed' }), ['closed']);
  assert.deepEqual(await titles({ institution, sector: 'Turizëm' }), ['today', 'expired!']);

  const options = (await call('one', 'GET', '/grants/options')).body;
  assert.ok(options.institutions.includes(institution));
  assert.ok(options.sectors.includes('IT'));
});

test('an application is created once per business and grant, and followed up', async () => {
  const grantId = (await createGrant()).body.id;
  const body = { businessId: mine.id, grantId, status: 'Draft', notes: 'N' };
  const created = await call('one', 'POST', '/applications', body);
  assert.equal(created.status, 201);
  const duplicate = await call('one', 'POST', '/applications', body);
  assert.deepEqual([duplicate.status, duplicate.body.code], [409, 'APPLICATION_EXISTS']);
  await assert.rejects(GrantApplication.create({ businessId: mine.id, grantId }), {
    name: 'SequelizeUniqueConstraintError',
  });

  const path = `/applications/${created.body.id}`;
  let shown = (await call('one', 'GET', path)).body;
  assert.equal(shown.submissionDate, null);
  assert.equal(shown.business.assignedEmployee.id, users.one.id);

  for (const status of ['In Progress', 'Submitted', 'Approved', 'Rejected', 'Withdrawn']) {
    assert.equal((await call('one', 'PATCH', `${path}/status`, { status })).status, 200, status);
  }
  shown = (await call('one', 'GET', path)).body;
  assert.deepEqual([shown.status, shown.submissionDate, shown.notes], ['Withdrawn', today(), 'N']);
  assert.equal((await call('one', 'PATCH', `${path}/status`, { status: 'Interested' })).status, 400);
  assert.equal(
    await AuditLog.count({
      where: { entityType: 'application', entityId: shown.id, action: 'application_status_changed' },
    }),
    5
  );

  const edit = { ...body, businessId: theirs.id, status: 'Submitted', submissionDate: day(-3), notes: 'M' };
  assert.equal((await call('one', 'PUT', path, edit)).status, 200);
  shown = (await call('one', 'GET', path)).body;
  assert.deepEqual([shown.businessId, shown.submissionDate, shown.notes], [mine.id, day(-3), 'M']);

  const business = (await call('one', 'GET', `/businesses/${mine.id}`)).body.business;
  assert.ok(business.grantApplications.some((item) => item.id === shown.id));

  const blocked = await call('admin', 'DELETE', `/grants/${grantId}`);
  assert.deepEqual([blocked.status, blocked.body.code], [409, 'GRANT_HAS_APPLICATIONS']);
  assert.equal((await call('one', 'DELETE', path)).status, 204);
  assert.equal((await call('admin', 'DELETE', `/grants/${grantId}`)).status, 204);
});

test('applications need an open grant, and can be filtered', async () => {
  const closed = (await createGrant({ status: 'Closed' })).body.id;
  const refused = await call('one', 'POST', '/applications', { businessId: mine.id, grantId: closed, status: 'Draft' });
  assert.equal(refused.body.code, 'GRANT_NOT_OPEN');
  const missing = await call('one', 'POST', '/applications', { businessId: mine.id, grantId: 2147483647, status: 'Draft' });
  assert.ok(missing.body.fields.grantId);

  const grantId = (await createGrant({ title: `${tag} Searchable` })).body.id;
  await call('one', 'POST', '/applications', { businessId: mine.id, grantId, status: 'Submitted' });
  const total = async (params) => (await query('one', '/applications', params)).body.total;
  assert.equal(await total({ search: `${tag} Searchable` }), 1);
  assert.equal(await total({ search: `${tag} Mine`, grantId }), 1);
  assert.equal(await total({ grantId, businessId: mine.id, status: 'Submitted' }), 1);
  assert.equal(await total({ grantId, status: 'Draft' }), 0);
  assert.equal(await total({ grantId, businessId: theirs.id }), 0);
});

test('a project is created, viewed, edited and deleted', async () => {
  const created = await call('one', 'POST', '/projects', projectBody(mine, {
    description: 'D',
    startDate: day(-10),
    deadline: day(-1),
    assignedEmployeeId: users.two.id,
  }));
  assert.equal(created.status, 201);
  const path = `/projects/${created.body.id}`;
  let shown = (await call('one', 'GET', path)).body;
  assert.equal(shown.assignedEmployee.id, users.one.id);
  assert.equal(shown.overdue, true);

  await call('one', 'PATCH', `${path}/status`, { status: 'In Progress' });
  shown = (await call('one', 'GET', path)).body;
  assert.deepEqual([shown.status, shown.name], ['In Progress', `${tag} Project`]);

  const edit = projectBody(theirs, { name: 'Edited', status: 'Completed', progress: 100, deadline: day(-1), assignedEmployeeId: users.two.id });
  await call('one', 'PUT', path, edit);
  shown = (await call('one', 'GET', path)).body;
  assert.deepEqual(
    [shown.name, shown.progress, shown.businessId, shown.assignedEmployee.id, shown.overdue],
    ['Edited', 100, mine.id, users.one.id, false]
  );
  await call('admin', 'PUT', path, edit);
  assert.equal((await Project.findByPk(shown.id)).assignedEmployeeId, users.two.id);
  assert.equal((await call('one', 'DELETE', path)).status, 204);
  assert.equal((await call('one', 'GET', path)).status, 404);
});

test('project rules: active client, valid dates and progress', async () => {
  const lead = await createBusiness({ status: 'Lead', assignedEmployeeId: users.one.id });
  assert.equal((await call('one', 'POST', '/projects', projectBody(lead))).body.code, 'BUSINESS_NOT_ACTIVE');
  const field = async (extra) =>
    Object.keys((await call('one', 'POST', '/projects', projectBody(mine, extra))).body.fields);
  assert.deepEqual(await field({ startDate: day(5), deadline: day(1) }), ['deadline']);
  assert.deepEqual(await field({ progress: 101 }), ['progress']);
  assert.deepEqual(await field({ status: 'X' }), ['status']);
});

test('projects can be searched and filtered', async () => {
  await call('one', 'POST', '/projects', projectBody(mine, { name: `${tag} Findme`, status: 'On Hold' }));
  const total = async (as, params) =>
    (await query(as, '/projects', { search: `${tag} Findme`, ...params })).body.total;
  assert.equal(await total('one', {}), 1);
  assert.equal(await total('one', { status: 'On Hold', businessId: mine.id }), 1);
  assert.equal(await total('one', { status: 'Planned' }), 0);
  assert.equal(await total('admin', { assignedEmployeeId: users.one.id }), 1);
  assert.equal(await total('admin', { assignedEmployeeId: users.two.id }), 0);
});

test('an employee cannot reach a colleague’s applications or projects', async () => {
  const grantId = (await createGrant({ title: `${tag} Shared` })).body.id;
  const application = await GrantApplication.create({ businessId: theirs.id, grantId, notes: 'SECRET' });
  const project = await Project.create({
    businessId: theirs.id,
    name: `${tag} Secret`,
    assignedEmployeeId: users.two.id,
  });
  const cases = [
    ['applications', application, { businessId: theirs.id, grantId, status: 'Draft' }],
    ['projects', project, projectBody(theirs)],
  ];
  for (const [type, record, body] of cases) {
    const path = `/${type}/${record.id}`;
    assert.equal((await call('one', 'GET', path)).status, 404, type);
    assert.equal((await call('one', 'PUT', path, body)).status, 404, type);
    assert.equal((await call('one', 'PATCH', `${path}/status`, { status: body.status })).status, 404, type);
    assert.equal((await call('one', 'DELETE', path)).status, 404, type);
    assert.ok((await call('one', 'POST', `/${type}`, body)).body.fields.businessId, type);
    assert.equal((await query('one', `/${type}`, { businessId: theirs.id })).body.total, 0, type);
    assert.equal((await call('two', 'GET', path)).status, 200, type);
    assert.equal((await call('admin', 'GET', path)).status, 200, type);
  }
  assert.deepEqual((await call('one', 'GET', `/grants/${grantId}`)).body.applications, []);
  assert.equal((await call('two', 'GET', `/grants/${grantId}`)).body.applications.length, 1);
  const options = (await call('one', 'GET', '/applications/options')).body;
  assert.ok(!options.businesses.some((business) => business.id === theirs.id));
});
