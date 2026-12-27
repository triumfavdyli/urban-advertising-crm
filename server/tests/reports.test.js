import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  Activity,
  Commission,
  Grant,
  GrantApplication,
  Lead,
  Partner,
  Project,
  Referral,
  Task,
} from '../models/index.js';
import { cleanUp, createBusiness, createUser, login, request, startServer, trackGrant } from './helpers.js';

const IN = new Date(2001, 2, 10, 12);
const MARCH = 'from=2001-03-01&to=2001-03-31';
const users = {};
const cookies = {};
const partners = {};
const report = async (who, query = MARCH) => {
  const response = await request('GET', `/crm/reports?${query}`, { cookie: cookies[who] });
  assert.equal(response.status, 200, response.text);
  return response.body;
};
const counts = (rows) =>
  Object.fromEntries(rows.filter(({ count }) => count).map(({ status, count }) => [status, count]));
const sum = (rows) => rows.reduce((total, { count }) => total + count, 0);

before(async () => {
  await startServer();
  const roles = { admin: 'admin', one: 'employee', two: 'employee', client: 'client', partner: 'partner', other: 'partner' };
  for (const [key, role] of Object.entries(roles)) {
    users[key] = await createUser(role, { fullName: `Report ${key}` });
    cookies[key] = (await login(users[key])).cookie;
  }
  for (const key of ['partner', 'other']) {
    partners[key] = await Partner.create({ userId: users[key].id, referralCode: `R${users[key].id}` });
  }
  const grant = await Grant.create({ title: 'Report', institution: 'I', deadline: '2099-01-01', status: 'Open' });
  trackGrant(grant.id);

  for (const [who, status, leadStatus] of [
    ['one', 'Active Client', 'Won'],
    ['one', 'Lead', 'Contacted'],
    ['two', 'Prospect', 'Lost'],
  ]) {
    const assignedEmployeeId = users[who].id;
    const business = await createBusiness({ status, source: 'Website', assignedEmployeeId, createdAt: IN });
    const base = { businessId: business.id, createdAt: IN };
    await Lead.create({ ...base, title: 'L', status: leadStatus, assignedEmployeeId });
    await Activity.create({ ...base, userId: assignedEmployeeId, type: 'Call', description: 'D', activityDate: IN });
    await Task.create({ ...base, title: 'T', assignedUserId: assignedEmployeeId, createdById: assignedEmployeeId, dueDate: IN, status: who === 'one' ? 'Pending' : 'Completed' });
    await GrantApplication.create({ ...base, grantId: grant.id, status: 'Approved' });
    await Project.create({ ...base, name: 'P', assignedEmployeeId, status: 'In Progress' });
    const partner = partners[who === 'one' ? 'partner' : 'other'];
    const referral = await Referral.create({ ...base, partnerId: partner.id, referralDate: '2001-03-31', status: leadStatus === 'Won' ? 'Converted' : 'New' });
    await Commission.create({ partnerId: partner.id, referralId: referral.id, amount: '10.10', status: who === 'one' ? 'Paid' : 'Pending', createdAt: IN });
  }
});
after(cleanUp);

test('only admins and employees see reports', async () => {
  for (const [who, status] of [['client', 403], ['partner', 403], ['nobody', 401]]) {
    assert.equal((await request('GET', '/crm/reports', { cookie: cookies[who] })).status, status);
  }
});

test('admins see the records of everyone in the period', async () => {
  const data = await report('admin');
  assert.equal(data.scope, 'all');
  assert.deepEqual(counts(data.businessesByStatus), { Prospect: 1, Lead: 1, 'Active Client': 1 });
  assert.deepEqual(counts(data.businessesBySource), { Website: 3 });
  assert.deepEqual(counts(data.leads), { Contacted: 1, Won: 1, Lost: 1 });
  assert.deepEqual(counts(data.activities), { Call: 3 });
  assert.deepEqual(counts(data.tasks), { Pending: 2, Completed: 1 });
  assert.equal(data.overdueTasks, 2);
  assert.deepEqual(counts(data.applications), { Approved: 3 });
  assert.deepEqual(counts(data.projects), { 'In Progress': 3 });
  assert.deepEqual(counts(data.referrals), { New: 2, Converted: 1 });
  assert.deepEqual(data.commissions, [
    { status: 'Pending', count: 1, amount: '10.10' },
    { status: 'Approved', count: 0, amount: '0.00' },
    { status: 'Paid', count: 2, amount: '20.20' },
  ]);
  assert.deepEqual(data.partners, [
    { partnerId: partners.partner.id, name: 'Report partner', referrals: 2, converted: 1, commissions: '20.20' },
    { partnerId: partners.other.id, name: 'Report other', referrals: 1, converted: 0, commissions: '10.10' },
  ]);
});

test('employees see only their own records and no commissions', async () => {
  const one = await report('one');
  assert.equal(one.scope, 'assigned');
  assert.deepEqual(counts(one.businessesByStatus), { Lead: 1, 'Active Client': 1 });
  assert.deepEqual(counts(one.leads), { Contacted: 1, Won: 1 });
  for (const name of ['activities', 'tasks', 'applications', 'projects', 'referrals']) {
    assert.equal(sum(one[name]), 2, name);
  }
  assert.equal(one.commissions, null);
  assert.deepEqual(one.partners, [
    { partnerId: partners.partner.id, name: 'Report partner', referrals: 2, converted: 1 },
  ]);
  const two = await report('two');
  assert.equal(sum(two.businessesByStatus), 1);
  assert.equal(two.overdueTasks, 0);
  assert.deepEqual(two.partners.map(({ name }) => name), ['Report other']);
});

test('the numbers match the lists of the CRM', async () => {
  const data = await report('one', '');
  for (const [name, path] of [
    ['businessesByStatus', 'businesses'],
    ['leads', 'leads'],
    ['activities', 'activities'],
    ['tasks', 'tasks'],
    ['applications', 'applications'],
    ['projects', 'projects'],
    ['referrals', 'referrals'],
  ]) {
    const list = await request('GET', `/crm/${path}`, { cookie: cookies.one });
    assert.equal(sum(data[name]), list.body.total, name);
  }
});

test('both days of the period are included', async () => {
  const total = async (query) => sum((await report('one', query)).leads);
  assert.equal(await total('from=2001-03-10&to=2001-03-10'), 2);
  assert.equal(await total('from=2001-03-11'), 0);
  assert.equal(await total('to=2001-03-09'), 0);
  assert.equal(await total('to=2001-03-10'), 2);
  const referrals = async (query) => sum((await report('one', query)).referrals);
  assert.equal(await referrals('from=2001-03-31&to=2001-03-31'), 2);
  assert.equal(await referrals('to=2001-03-30'), 0);
  for (const query of ['from=2001-03-02&to=2001-03-01', 'from=x', 'to=2001-02-30']) {
    assert.equal((await request('GET', `/crm/reports?${query}`, { cookie: cookies.one })).status, 400);
  }
});
