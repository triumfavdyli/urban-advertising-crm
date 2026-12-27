import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Activity, Lead, Project, Task } from '../models/index.js';
import { cleanUp, createBusiness, createUser, login, request, startServer } from './helpers.js';

const HOUR = 60 * 60 * 1000;
const users = {};

const dashboard = async (user) =>
  request('GET', '/crm/dashboard', { cookie: (await login(user)).cookie });

before(async () => {
  await startServer();
  for (const role of ['admin', 'employee', 'client', 'partner']) {
    users[role] = await createUser(role);
  }
  users.other = await createUser('employee');
  users.empty = await createUser('employee');

  const mine = { assignedEmployeeId: users.employee.id };
  const others = { assignedEmployeeId: users.other.id };
  const active = await createBusiness({ ...mine, name: 'Mine', status: 'Active Client' });
  const lead = await createBusiness({ ...mine, status: 'Lead' });
  const foreign = await createBusiness({ ...others, name: 'Foreign', status: 'Active Client' });

  await Lead.create({ ...mine, businessId: active.id, status: 'Won' });
  await Lead.create({ ...mine, businessId: lead.id, status: 'New' });
  await Lead.create({ ...others, businessId: foreign.id, status: 'Won' });

  const project = { ...mine, businessId: active.id, name: 'P' };
  await Project.create({ ...project, status: 'In Progress' });
  await Project.create({ ...project, status: 'Completed' });

  const task = { assignedUserId: users.employee.id, createdById: users.admin.id };
  const past = new Date(Date.now() - HOUR);
  const future = new Date(Date.now() + HOUR);
  await Task.create({ ...task, title: 'future', dueDate: future });
  await Task.create({ ...task, title: 'late', dueDate: past });
  await Task.create({ ...task, title: 'late started', dueDate: past, status: 'In Progress' });
  await Task.create({ ...task, title: 'done', dueDate: past, status: 'Completed' });
  await Task.create({ ...task, title: 'foreign', dueDate: past, assignedUserId: users.other.id });

  const activity = (businessId, userId, description, hoursAgo) =>
    Activity.create({
      businessId,
      userId,
      description,
      type: 'Call',
      activityDate: new Date(Date.now() - hoursAgo * HOUR),
    });
  await activity(active.id, users.other.id, 'on my business', 2);
  await activity(foreign.id, users.employee.id, 'recorded by me', 1);
  await activity(foreign.id, users.other.id, 'not mine', 0);
});
after(cleanUp);

test('only admin and employee can open the dashboard', async () => {
  assert.equal((await request('GET', '/crm/dashboard')).status, 401);
  assert.equal((await dashboard(users.client)).status, 403);
  assert.equal((await dashboard(users.partner)).status, 403);
  assert.equal((await dashboard(users.admin)).status, 200);
});

test('an employee sees only their own numbers and lists', async () => {
  const { body, text } = await dashboard(users.employee);
  assert.equal(body.scope, 'assigned');
  assert.deepEqual(body.totals, {
    businesses: 2,
    activeClients: 1,
    leads: 2,
    activeProjects: 1,
    pendingTasks: 2,
    overdueTasks: 2,
  });
  assert.deepEqual(
    body.leadsByStatus.map((row) => row.count),
    [1, 0, 0, 0, 1, 0]
  );
  assert.deepEqual(
    body.recentActivities.map((row) => row.description),
    ['recorded by me', 'on my business']
  );
  assert.deepEqual(
    body.openTasks.map((row) => [row.title, row.overdue]),
    [
      ['late', true],
      ['late started', true],
      ['future', false],
    ]
  );
  assert.doesNotMatch(text, /password|\$2b\$/);
});

test('an employee without records gets zeros and empty lists', async () => {
  const { body } = await dashboard(users.empty);
  assert.ok(Object.values(body.totals).every((value) => value === 0));
  assert.deepEqual(body.recentActivities, []);
  assert.deepEqual(body.openTasks, []);
});

test('admin totals equal direct SQL counts', async () => {
  const count = () =>
    sequelize.query(
      `SELECT (SELECT COUNT(*) FROM businesses) AS businesses,
        (SELECT COUNT(*) FROM businesses WHERE status = 'Active Client') AS activeClients,
        (SELECT COUNT(*) FROM leads) AS leads,
        (SELECT COUNT(*) FROM projects WHERE status = 'In Progress') AS activeProjects,
        (SELECT COUNT(*) FROM tasks WHERE status = 'Pending') AS pendingTasks,
        (SELECT COUNT(*) FROM tasks WHERE status <> 'Completed' AND due_date < UTC_TIMESTAMP()) AS overdueTasks`,
      { type: QueryTypes.SELECT }
    );
  const { cookie } = await login(users.admin);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const [before] = await count();
    const { body } = await request('GET', '/crm/dashboard', { cookie });
    const [afterwards] = await count();
    if (JSON.stringify(before) === JSON.stringify(afterwards)) {
      assert.equal(body.scope, 'all');
      assert.deepEqual(body.totals, before);
      return;
    }
  }
  assert.fail('counts never settled');
});
