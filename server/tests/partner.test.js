import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Commission, Partner, Referral, User } from '../models/index.js';
import { today } from '../utils/dates.js';
import {
  PASSWORD,
  cleanUp,
  createBusiness,
  createUser,
  login,
  request,
  startServer,
} from './helpers.js';

const tag = `T${Date.now()}`;
const users = {};
const cookies = {};
const partner = {};
const firm = {};
const referral = {};
const commission = {};
const code = (side) => `${tag}-${side}`;

const as = (who, method, path, body) => request(method, path, { body, cookie: cookies[who] });
const own = (who, method, path, body) => as(who, method, `/partner${path}`, body);
const crm = (who, method, path, body) => as(who, method, `/crm${path}`, body);
const refer = (who, side, partnerSide, extra) =>
  crm(who, 'POST', '/referrals', {
    businessId: firm[side].id,
    referralCode: code(partnerSide),
    referralDate: today(),
    status: 'New',
    ...extra,
  });
const pay = (referralId, amount, status, extra) =>
  crm('admin', 'POST', '/commissions', { referralId, amount, status, ...extra });

before(async () => {
  await startServer();
  users.admin = await createUser('admin');
  users.staffA = await createUser('employee');
  users.staffB = await createUser('employee');
  users.client = await createUser('client');
  users.partnerA = await createUser('partner', { fullName: `${tag} Partner A` });
  users.partnerB = await createUser('partner', { fullName: `${tag} Partner B` });
  users.lost = await createUser('partner');
  for (const key of Object.keys(users)) cookies[key] = (await login(users[key])).cookie;

  for (const side of ['A', 'B']) {
    partner[side] = await Partner.create({
      userId: users[`partner${side}`].id,
      referralCode: code(side),
      notes: 'INTERNAL',
    });
    firm[side] = await createBusiness({
      name: `${tag} Firm ${side}`,
      phone: '+383 44 999 999',
      assignedEmployeeId: users[`staff${side}`].id,
      notes: 'INTERNAL',
    });
  }
  for (const side of ['A', 'B']) {
    const created = await refer(`staff${side}`, side, side, { notes: 'INTERNAL' });
    assert.equal(created.status, 201, created.text);
    referral[side] = created.body.id;
    const paid = await pay(referral[side], side === 'A' ? 10.1 : 77, 'Pending', { notes: 'INTERNAL' });
    assert.equal(paid.status, 201, paid.text);
    commission[side] = paid.body.id;
  }
});
after(cleanUp);

test('the partner area is only for partners with a profile', async () => {
  const endpoints = [
    'GET /dashboard',
    'GET /referrals',
    'GET /referrals/1',
    'GET /commissions',
    'GET /profile',
    'PUT /profile',
    'PUT /password',
  ];
  for (const endpoint of endpoints) {
    const [method, path] = endpoint.split(' ');
    const body = method === 'GET' ? undefined : {};
    assert.equal((await request(method, `/partner${path}`, { body })).status, 401, endpoint);
    for (const who of ['admin', 'staffA', 'client']) {
      assert.equal((await own(who, method, path, body)).status, 403, `${who} ${endpoint}`);
    }
    assert.equal((await own('lost', method, path, body)).body.code, 'PROFILE_NOT_FOUND', endpoint);
  }
});

test('partners reach nothing in the CRM, accounts or Client Portal', async () => {
  const paths = [
    '/crm/dashboard',
    '/crm/businesses',
    `/crm/businesses/${firm.A.id}`,
    '/crm/leads',
    '/crm/activities',
    '/crm/tasks',
    '/crm/grants',
    '/crm/applications',
    '/crm/projects',
    '/crm/documents',
    '/crm/service-requests',
    '/crm/form-options',
    '/crm/referrals',
    `/crm/referrals/${referral.A}`,
    '/crm/partners',
    `/crm/partners/${partner.A.id}`,
    '/crm/commissions',
    '/client/dashboard',
    '/client/business',
    '/client/documents',
    '/accounts',
  ];
  for (const path of paths) assert.equal((await as('partnerA', 'GET', path)).status, 403, path);

  const writes = [
    ['POST', '/crm/referrals'],
    ['PUT', `/crm/referrals/${referral.A}`],
    ['PATCH', `/crm/referrals/${referral.A}/status`],
    ['DELETE', `/crm/referrals/${referral.A}`],
    ['POST', '/crm/commissions'],
    ['PUT', `/crm/commissions/${commission.A}`],
    ['DELETE', `/crm/commissions/${commission.A}`],
    ['PUT', `/accounts/${users.partnerA.id}`],
  ];
  for (const [method, path] of writes) {
    const body = { status: 'Converted', amount: 9999, referralId: referral.A };
    assert.equal((await as('partnerA', method, path, body)).status, 403, `${method} ${path}`);
  }
  for (const [method, path] of [
    ['POST', '/referrals'],
    ['PUT', `/referrals/${referral.A}`],
    ['DELETE', `/referrals/${referral.A}`],
    ['POST', '/commissions'],
    ['PUT', `/commissions/${commission.A}`],
  ]) {
    assert.equal((await own('partnerA', method, path, {})).status, 404, `${method} ${path}`);
  }
});

test('each partner only sees their own referrals and commissions', async () => {
  for (const [side, other] of [['A', 'B'], ['B', 'A']]) {
    const who = `partner${side}`;
    const list = await own(who, 'GET', '/referrals');
    assert.deepEqual(list.body.items.map(({ id }) => id), [referral[side]]);
    const details = await own(who, 'GET', `/referrals/${referral[side]}`);
    assert.equal(details.status, 200);
    assert.equal((await own(who, 'GET', `/referrals/${referral[other]}`)).status, 404);

    const query = `?partnerId=${partner[other].id}`;
    const commissions = await own(who, 'GET', `/commissions${query}`);
    assert.deepEqual(commissions.body.items.map(({ id }) => id), [commission[side]]);
    assert.equal((await own(who, 'GET', `/referrals${query}`)).body.total, 1);
    assert.equal((await own(who, 'GET', `/referrals?search=Firm ${other}`)).body.total, 0);

    const dashboard = await own(who, 'GET', '/dashboard');
    assert.equal(dashboard.body.partner.referralCode, code(side));
    for (const { text } of [list, details, commissions, dashboard]) {
      assert.ok(!text.includes(`Firm ${other}`), 'data of the other partner');
      assert.ok(!text.includes(code(other)), 'code of the other partner');
      assert.ok(!/INTERNAL|999 999|staff|employee|notes/i.test(text), text);
    }
  }
  const { body } = await own('partnerA', 'GET', `/referrals/${referral.A}`);
  assert.deepEqual(Object.keys(body).sort(), [
    'business',
    'commissions',
    'id',
    'referralDate',
    'status',
    'updates',
  ]);
  assert.deepEqual(body.business, { name: `${tag} Firm A` });
});

test('employees manage the referrals of their own businesses only', async () => {
  const list = async (who) =>
    (await crm(who, 'GET', `/referrals?search=${tag}`)).body.items.map(({ id }) => id).sort();
  assert.deepEqual(await list('staffA'), [referral.A]);
  assert.deepEqual(await list('admin'), [referral.A, referral.B]);

  const update = { referralDate: today(), status: 'Contacted', notes: null };
  for (const [method, path, body] of [
    ['GET', `/referrals/${referral.B}`],
    ['PUT', `/referrals/${referral.B}`, update],
    ['PATCH', `/referrals/${referral.B}/status`, { status: 'Converted' }],
    ['DELETE', `/referrals/${referral.B}`],
  ]) {
    assert.equal((await crm('staffA', method, path, body)).status, 404, `${method} ${path}`);
  }
  assert.equal((await Referral.findByPk(referral.B)).status, 'New');
  assert.notEqual((await refer('staffA', 'B', 'A')).status, 201);

  assert.equal((await crm('staffA', 'GET', `/referrals/${referral.A}`)).body.commissions, undefined);
  assert.equal((await crm('admin', 'GET', `/referrals/${referral.A}`)).body.commissions.length, 1);
  for (const path of ['/commissions', '/partners', `/partners/${partner.A.id}`]) {
    assert.equal((await crm('staffA', 'GET', path)).status, 403, path);
  }
  const details = await crm('staffA', 'GET', `/referrals/${referral.A}`);
  assert.equal(details.body.business.assignedEmployee.id, users.staffA.id);
  const business = await crm('staffA', 'GET', `/businesses/${firm.A.id}`);
  assert.equal(business.body.business.referrals[0].partner.referralCode, code('A'));
});

test('a referral needs a valid code and is unique per partner and business', async () => {
  assert.equal((await refer('admin', 'A', 'A')).body.code, 'REFERRAL_EXISTS');
  assert.equal((await refer('admin', 'A', 'unknown')).body.code, 'REFERRAL_CODE_UNKNOWN');
  await User.update({ isActive: false }, { where: { id: users.lost.id } });
  await Partner.create({ userId: users.lost.id, referralCode: code('LOST') });
  assert.equal((await refer('admin', 'A', 'LOST')).body.code, 'REFERRAL_CODE_UNKNOWN');
  const future = await refer('admin', 'A', 'B', { referralDate: '2099-01-01' });
  assert.deepEqual(Object.keys(future.body.fields), ['referralDate']);
  assert.equal((await refer('admin', 'A', 'B', { status: 'Won' })).status, 400);

  const second = await refer('admin', 'A', 'B', { referralCode: code('B').toLowerCase() });
  assert.equal(second.status, 201);
  assert.equal((await crm('admin', 'DELETE', `/referrals/${second.body.id}`)).status, 204);

  const used = await crm('admin', 'DELETE', `/referrals/${referral.A}`);
  assert.equal(used.body.code, 'REFERRAL_HAS_COMMISSIONS');
  const business = await crm('admin', 'DELETE', `/businesses/${firm.A.id}`);
  assert.equal(business.body.code, 'BUSINESS_HAS_RECORDS');
});

test('the partner sees status changes, and changing the status keeps the notes', async () => {
  for (const status of ['Contacted', 'Interested', 'Converted']) {
    const changed = await crm('staffA', 'PATCH', `/referrals/${referral.A}/status`, { status });
    assert.equal(changed.status, 200);
  }
  assert.equal((await Referral.findByPk(referral.A)).notes, 'INTERNAL');
  const { body } = await own('partnerA', 'GET', `/referrals/${referral.A}`);
  assert.equal(body.status, 'Converted');
  assert.deepEqual(
    body.updates.map(({ event, from, to }) => [event, from, to]),
    [
      ['status', 'Interested', 'Converted'],
      ['status', 'Contacted', 'Interested'],
      ['status', 'New', 'Contacted'],
      ['created', null, null],
    ]
  );
  const filtered = async (status) =>
    (await own('partnerA', 'GET', `/referrals?status=${status}`)).body.total;
  assert.equal(await filtered('Converted'), 1);
  assert.equal(await filtered('New'), 0);
});

test('commission totals and statuses are calculated from the records', async () => {
  const approved = await pay(referral.A, 20.2, 'Approved', { paymentDate: '2026-01-01' });
  const paid = await pay(referral.A, 30.3, 'Paid');
  assert.equal((await Commission.findByPk(approved.body.id)).paymentDate, null);
  const stored = await Commission.findByPk(paid.body.id);
  assert.equal(stored.paymentDate, today());
  assert.equal(stored.partnerId, partner.A.id);

  const money = ({ total, paid: settled, unpaid }) => [total, settled, unpaid].map(Number);
  const list = await own('partnerA', 'GET', '/commissions?status=Paid');
  assert.equal(list.body.total, 1);
  assert.deepEqual(money(list.body.totals), [60.6, 30.3, 30.3]);
  const { totals } = (await own('partnerA', 'GET', '/dashboard')).body;
  assert.deepEqual(money(totals.commissions), [60.6, 30.3, 30.3]);
  assert.deepEqual([totals.referrals, totals.pending, totals.converted], [1, 0, 1]);
  const other = (await own('partnerB', 'GET', '/dashboard')).body.totals;
  assert.deepEqual(money(other.commissions), [77, 0, 77]);
  assert.deepEqual([other.referrals, other.pending, other.converted], [1, 1, 0]);

  const change = (status, extra) =>
    crm('admin', 'PUT', `/commissions/${commission.A}`, {
      referralId: referral.B,
      amount: 10.1,
      status,
      ...extra,
    });
  assert.equal((await change('Approved')).status, 200);
  assert.equal((await change('Paid', { paymentDate: '2026-02-03' })).status, 200);
  const changed = await Commission.findByPk(commission.A);
  assert.deepEqual(
    [changed.referralId, changed.partnerId, changed.paymentDate],
    [referral.A, partner.A.id, '2026-02-03']
  );
  const after = (await own('partnerA', 'GET', '/dashboard')).body.totals.commissions;
  assert.deepEqual(money(after), [60.6, 40.4, 20.2]);

  const refused = await crm('admin', 'DELETE', `/commissions/${commission.A}`);
  assert.equal(refused.body.code, 'COMMISSION_PAID');
  assert.equal((await crm('admin', 'DELETE', `/commissions/${approved.body.id}`)).status, 204);

  for (const amount of [0, -5, 1.234, 'x', null]) {
    assert.equal((await pay(referral.A, amount, 'Pending')).status, 400, String(amount));
  }
  assert.equal((await pay(999999999, 5, 'Pending')).status, 400);
  assert.equal((await pay(referral.A, 5, 'Refunded')).status, 400);
});

test('the commission form offers every partner, and referrals with their partner', async () => {
  const newcomer = await createUser('partner', { fullName: `${tag} Newcomer` });
  const { id } = await Partner.create({ userId: newcomer.id, referralCode: code('NEW') });
  const { body } = await crm('admin', 'GET', '/commissions/options');
  const byId = Object.fromEntries(body.partners.map((item) => [item.id, item.user.fullName]));
  assert.equal(body.partners.length, await Partner.count());
  assert.equal(byId[id], `${tag} Newcomer`);
  assert.equal(byId[partner.A.id], `${tag} Partner A`);
  const own = (partnerId) =>
    body.referrals.filter((item) => item.partnerId === partnerId).map((item) => item.id);
  assert.deepEqual([own(partner.A.id), own(partner.B.id), own(id)], [[referral.A], [referral.B], []]);
});

test('admins see partners with their referrals, commissions and totals', async () => {
  const list = await crm('admin', 'GET', `/partners?search=${tag} Partner A`);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.items[0].totals.referrals, 1);
  const details = await crm('admin', 'GET', `/partners/${partner.A.id}`);
  assert.deepEqual(details.body.referrals.map(({ id }) => id), [referral.A]);
  assert.equal(details.body.commissions.length, 2);
  assert.ok(!details.text.includes('password'));
  assert.equal((await crm('admin', 'GET', '/partners/999999999')).status, 404);
  const commissions = await crm('admin', 'GET', `/commissions?partnerId=${partner.B.id}`);
  assert.deepEqual(commissions.body.items.map(({ id }) => id), [commission.B]);
});

test('partners change only their name, company, phone and password', async () => {
  const response = await own('partnerA', 'PUT', '/profile', {
    fullName: 'New Name',
    companyName: 'New Company',
    phone: '+383 44 123 456',
    role: 'admin',
    email: 'other@test.example',
    isActive: false,
    referralCode: 'HACKED',
    notes: 'HACKED',
    userId: users.partnerB.id,
    id: partner.B.id,
  });
  assert.equal(response.status, 200, response.text);
  assert.ok(!response.text.includes('INTERNAL'));
  const user = await User.findByPk(users.partnerA.id);
  assert.deepEqual(
    [user.fullName, user.role, user.email, user.isActive],
    ['New Name', 'partner', users.partnerA.email, true]
  );
  const profile = await Partner.findByPk(partner.A.id);
  assert.deepEqual(
    [profile.companyName, profile.phone, profile.referralCode, profile.notes, profile.userId],
    ['New Company', '+383 44 123 456', code('A'), 'INTERNAL', users.partnerA.id]
  );
  assert.equal((await Partner.findByPk(partner.B.id)).companyName, null);
  const invalid = await own('partnerA', 'PUT', '/profile', { fullName: 'X', phone: 'abc' });
  assert.deepEqual(Object.keys(invalid.body.fields).sort(), ['fullName', 'phone']);

  const newPassword = `${PASSWORD}-new`;
  const change = (currentPassword) =>
    own('partnerA', 'PUT', '/password', { currentPassword, newPassword });
  assert.equal((await change('wrong')).body.code, 'WRONG_PASSWORD');
  const changed = await change(PASSWORD);
  assert.equal(changed.status, 204);
  assert.equal((await own('partnerA', 'GET', '/dashboard')).status, 401);
  const cookie = changed.setCookie.split(';')[0];
  assert.equal((await request('GET', '/partner/dashboard', { cookie })).status, 200);
  assert.equal((await login(users.partnerA)).status, 401);
  assert.equal((await login(users.partnerA, newPassword)).status, 200);
});

test('the commission totals belong to the chosen partner, never to another one', async () => {
  const none = await createUser('partner');
  const emptyPartner = await Partner.create({ userId: none.id, referralCode: `NONE-${none.id}` });
  const read = async (query) => {
    const { status, body, text } = await crm('admin', 'GET', `/commissions?${query}`);
    assert.equal(status, 200, text);
    return body;
  };
  const cents = (value) => Math.round(Number(value) * 100);
  const check = async (query) => {
    const { items, totals } = await read(query);
    const sum = (list) => list.reduce((result, { amount }) => result + cents(amount), 0);
    const paid = items.filter(({ status }) => status === 'Paid');
    assert.deepEqual(
      [cents(totals.total), cents(totals.paid), cents(totals.unpaid)],
      [sum(items), sum(paid), sum(items) - sum(paid)],
      query,
    );
    return items;
  };
  try {
    const a = `partnerId=${partner.A.id}`;
    const b = `partnerId=${partner.B.id}`;
    const empty = `partnerId=${emptyPartner.id}`;
    for (const [query, id] of [[a, partner.A.id], [empty, 0], [b, partner.B.id], [a, partner.A.id]]) {
      const items = await check(query);
      assert.equal(items.length > 0, id > 0, query);
      assert.ok(items.every(({ partnerId }) => partnerId === id), query);
    }
    assert.deepEqual(Object.values((await read(empty)).totals).map(Number), [0, 0, 0]);
    await check(`${a}&status=Paid`);
    await check(`${b}&status=Paid`);
    await check(`${a}&search=${encodeURIComponent(partner.A.referralCode)}`);
    assert.equal((await check(`${a}&search=${encodeURIComponent(partner.B.referralCode)}`)).length, 0);
    const totalOf = async (query) => cents((await read(query)).totals.total);
    const [beforeA, beforeB] = [await totalOf(a), await totalOf(b)];
    assert.ok((await totalOf('')) >= beforeA + beforeB);
    const created = await pay(referral.A, 12.34, 'Pending');
    assert.equal(created.status, 201, created.text);
    assert.equal((await Commission.findByPk(created.body.id)).partnerId, partner.A.id);
    assert.deepEqual([await totalOf(a), await totalOf(b)], [beforeA + 1234, beforeB]);
    const changed = await crm('admin', 'PUT', `/commissions/${created.body.id}`, {
      referralId: referral.B,
      amount: 20,
      status: 'Pending',
    });
    assert.equal(changed.status, 200, changed.text);
    assert.deepEqual([await totalOf(a), await totalOf(b)], [beforeA + 2000, beforeB]);
    assert.equal((await crm('admin', 'DELETE', `/commissions/${created.body.id}`)).status, 204);
    assert.deepEqual([await totalOf(a), await totalOf(b), await totalOf(empty)], [beforeA, beforeB, 0]);
  } finally {
    await emptyPartner.destroy();
  }
});
