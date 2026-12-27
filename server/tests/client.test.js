import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import {
  Business,
  ClientProfile,
  Contact,
  Document,
  GrantApplication,
  Notification,
  Project,
  ServiceRequest,
  User,
} from '../models/index.js';
import { today } from '../utils/dates.js';
import {
  PASSWORD,
  cleanUp,
  createBusiness,
  createUser,
  login,
  request,
  startServer,
  trackGrant,
  uploadFile,
} from './helpers.js';

const tag = `T${Date.now()}`;
const users = {};
const cookies = {};
const firm = {};
const project = {};
const application = {};
const PDF = Buffer.from('%PDF-1.4\n%%EOF');

const as = (who, method, path, body) => request(method, path, { body, cookie: cookies[who] });
const client = (who, method, path, body) => as(who, method, `/client${path}`, body);
const crm = (who, method, path, body) => as(who, method, `/crm${path}`, body);
const upload = (who, params, content = PDF, area = who.startsWith('client') ? '/client' : '/crm') =>
  uploadFile(`${area}/documents`, { fileName: 'plan.pdf', ...params }, content, cookies[who]);
const newest = async (who) => (await client(who, 'GET', '/notifications')).body.items[0];

before(async () => {
  await startServer();
  users.admin = await createUser('admin');
  users.staffA = await createUser('employee');
  users.staffB = await createUser('employee');
  users.clientA = await createUser('client');
  users.clientB = await createUser('client');
  users.lost = await createUser('client');
  users.partner = await createUser('partner');
  for (const key of Object.keys(users)) cookies[key] = (await login(users[key])).cookie;

  for (const side of ['A', 'B']) {
    firm[side] = await createBusiness({
      name: `${tag} Firm ${side}`,
      status: 'Active Client',
      assignedEmployeeId: users[`staff${side}`].id,
      notes: 'INTERNAL',
    });
    await ClientProfile.create({ userId: users[`client${side}`].id, businessId: firm[side].id });
    await Contact.create({ businessId: firm[side].id, fullName: `Contact ${side}`, notes: 'INTERNAL' });
    const { body } = await crm(`staff${side}`, 'POST', '/projects', {
      businessId: firm[side].id,
      name: `${tag} Project ${side}`,
      status: 'Planned',
      progress: 0,
    });
    project[side] = body.id;
  }
  const grant = await crm('admin', 'POST', '/grants', {
    title: `${tag} Grant`,
    institution: 'I',
    deadline: '2099-01-01',
    status: 'Open',
  });
  trackGrant(grant.body.id);
  for (const side of ['A', 'B']) {
    const { body } = await crm(`staff${side}`, 'POST', '/applications', {
      businessId: firm[side].id,
      grantId: grant.body.id,
      status: 'Draft',
      notes: 'INTERNAL',
    });
    application[side] = body.id;
  }
});
after(cleanUp);

test('the client area is only for clients with a business', async () => {
  const endpoints = [
    'GET /dashboard',
    'GET /business',
    'PUT /business',
    'GET /projects',
    'GET /projects/1',
    'GET /applications',
    'GET /applications/1',
    'POST /applications',
    'GET /grants',
    'GET /grants/1',
    'GET /documents',
    'GET /documents/options',
    'POST /documents',
    'GET /documents/1/file',
    'GET /service-requests',
    'POST /service-requests',
    'GET /service-requests/1',
    'GET /notifications',
    'GET /notifications/unread',
    'POST /notifications/read',
    'PATCH /notifications/1/read',
    'GET /profile',
    'PUT /profile',
    'PUT /password',
  ];
  for (const endpoint of endpoints) {
    const [method, path] = endpoint.split(' ');
    assert.equal((await request(method, `/client${path}`)).status, 401, `${endpoint} anonymous`);
    for (const who of ['admin', 'staffA', 'partner']) {
      assert.equal((await client(who, method, path)).status, 403, `${endpoint} as ${who}`);
    }
    const lost = await client('lost', method, path);
    assert.deepEqual([lost.status, lost.body.code], [404, 'PROFILE_NOT_FOUND'], endpoint);
  }
});

test('clients and partners cannot use the new CRM endpoints', async () => {
  for (const endpoint of [
    'GET /documents',
    'GET /documents/options',
    'POST /documents',
    'GET /documents/1/file',
    'PATCH /documents/1',
    'DELETE /documents/1',
    'GET /service-requests',
    'GET /service-requests/1',
    'PATCH /service-requests/1/status',
  ]) {
    const [method, path] = endpoint.split(' ');
    for (const who of ['clientA', 'partner']) {
      assert.equal((await crm(who, method, path)).status, 403, `${endpoint} as ${who}`);
    }
  }
});

test('lists contain only the own business, whatever ids are sent', async () => {
  const wrong = `?businessId=${firm.B.id}`;
  const projects = (await client('clientA', 'GET', `/projects${wrong}`)).body;
  assert.deepEqual(projects.items.map(({ id }) => id), [project.A]);
  const applications = (await client('clientA', 'GET', `/applications${wrong}`)).body;
  assert.deepEqual(applications.items.map(({ id }) => id), [application.A]);

  const business = await client('clientA', 'GET', `/business${wrong}`);
  assert.equal(business.body.business.id, firm.A.id);
  assert.deepEqual(business.body.business.contacts.map((contact) => contact.fullName), ['Contact A']);

  assert.equal((await client('clientA', 'GET', `/projects/${project.B}`)).status, 404);
  assert.equal((await client('clientA', 'GET', `/applications/${application.B}`)).status, 404);
});

test('no internal information reaches the client', async () => {
  const internal = /INTERNAL|"notes"|assignedEmployee|Test employee|"source"|storagePath/;
  for (const path of [
    '/dashboard',
    '/business',
    '/projects',
    `/projects/${project.A}`,
    '/applications',
    `/applications/${application.A}`,
    '/documents',
    '/documents/options',
    '/profile',
  ]) {
    const { status, text } = await client('clientA', 'GET', path);
    assert.equal(status, 200, path);
    assert.doesNotMatch(text, internal, path);
    assert.ok(!text.includes('Firm B') && !text.includes('Project B'), path);
  }
});

test('clients cannot change projects or applications', async () => {
  const change = { status: 'Completed', progress: 100 };
  for (const [method, path] of [
    ['POST', '/projects'],
    ['PUT', `/projects/${project.A}`],
    ['PATCH', `/projects/${project.A}/status`],
    ['DELETE', `/projects/${project.A}`],
    ['PUT', `/applications/${application.A}`],
    ['PATCH', `/applications/${application.A}/status`],
    ['DELETE', `/applications/${application.A}`],
  ]) {
    assert.equal((await client('clientA', method, path, change)).status, 404, `${method} ${path}`);
    assert.equal((await crm('clientA', method, path, change)).status, 403, `crm ${method} ${path}`);
  }
  assert.equal((await Project.findByPk(project.A)).status, 'Planned');
  assert.equal((await GrantApplication.findByPk(application.A)).status, 'Draft');
});

test('clients change only their contact details', async () => {
  const response = await client('clientA', 'PUT', '/business', {
    address: 'New address',
    phone: '+383 44 123 456',
    email: 'New@Firm.example',
    id: firm.B.id,
    name: 'Hacked',
    status: 'Inactive',
    assignedEmployeeId: users.staffB.id,
    notes: 'Hacked',
  });
  assert.equal(response.status, 200);
  const saved = await Business.findByPk(firm.A.id);
  assert.equal(saved.address, 'New address');
  assert.deepEqual(
    [saved.name, saved.status, saved.assignedEmployeeId, saved.notes],
    [firm.A.name, 'Active Client', users.staffA.id, 'INTERNAL']
  );
  assert.equal((await Business.findByPk(firm.B.id)).address, null);
  const invalid = await client('clientA', 'PUT', '/business', { phone: 'abc', email: 'x' });
  assert.deepEqual(Object.keys(invalid.body.fields).sort(), ['email', 'phone']);
});

test('project and application changes appear as updates and notifications', async () => {
  const base = { businessId: firm.A.id, name: `${tag} Project A` };
  await crm('staffA', 'PUT', `/projects/${project.A}`, { ...base, status: 'In Progress', progress: 40 });
  const shown = (await client('clientA', 'GET', `/projects/${project.A}`)).body;
  assert.deepEqual([shown.status, shown.progress], ['In Progress', 40]);
  assert.deepEqual(
    shown.updates.map(({ event, from, to }) => [event, from, to]),
    [
      ['progress', '0', '40'],
      ['status', 'Planned', 'In Progress'],
      ['created', null, null],
    ]
  );
  assert.match((await newest('clientA')).message, /Project A”: statusi “Në progres”, progresi 40%/);

  const count = () => Notification.count({ where: { userId: users.clientA.id } });
  const previous = await count();
  await crm('staffA', 'PUT', `/projects/${project.A}`, { ...base, status: 'In Progress', progress: 40 });
  assert.equal(await count(), previous);

  await crm('staffA', 'PUT', `/applications/${application.A}`, {
    businessId: firm.A.id,
    grantId: 1,
    status: 'Submitted',
    notes: 'INTERNAL',
    clientNote: 'Please send the balance sheet',
  });
  const details = (await client('clientA', 'GET', `/applications/${application.A}`)).body;
  assert.equal(details.clientNote, 'Please send the balance sheet');
  assert.equal(details.updates[0].to, 'Submitted');
  assert.match((await newest('clientA')).message, /I dorëzuar.*shënim të ri/);
  assert.equal(await Notification.count({ where: { userId: users.clientB.id } }), 2);
});

test('clients see only open grants that have not expired', async () => {
  const name = `${tag} Available`;
  const make = async (kind, extra) => {
    const { body } = await crm('admin', 'POST', '/grants', {
      title: `${name} ${kind}`,
      institution: 'Ministry',
      status: 'Open',
      ...extra,
    });
    trackGrant(body.id);
    return body.id;
  };
  const yesterday = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const later = await make('later', {
    deadline: '2099-01-01',
    description: 'D',
    amount: 5000,
    eligibleSectors: 'IT',
    eligibilityCriteria: 'E',
  });
  const lastDay = await make('today', { deadline: today() });
  const closed = await make('closed', { deadline: '2099-01-01', status: 'Closed' });
  const expired = await make('expired', { deadline: yesterday });

  const query = `/grants?search=${encodeURIComponent(name)}`;
  const ids = async (extra = '') =>
    (await client('clientA', 'GET', query + extra)).body.items.map(({ id }) => id);
  assert.deepEqual(await ids(), [lastDay, later]);
  assert.deepEqual(await ids('&status=Closed'), [lastDay, later], 'the status cannot be chosen');

  const { body } = await client('clientA', 'GET', `/grants/${later}`);
  assert.deepEqual(Object.keys(body).sort(), [
    'amount',
    'applicationId',
    'deadline',
    'description',
    'eligibilityCriteria',
    'eligibleSectors',
    'id',
    'institution',
    'maxAmount',
    'minAmount',
    'sourceUrl',
    'status',
    'title',
  ]);
  for (const id of [closed, expired]) {
    assert.equal((await client('clientA', 'GET', `/grants/${id}`)).status, 404);
  }

  const grant = { title: `${name} later`, institution: 'Ministry', deadline: '2099-01-01' };
  await crm('admin', 'PUT', `/grants/${later}`, { ...grant, status: 'Closed' });
  assert.deepEqual(await ids(), [lastDay]);

  for (const [method, path] of [
    ['POST', '/grants'],
    ['PUT', `/grants/${lastDay}`],
    ['DELETE', `/grants/${lastDay}`],
  ]) {
    assert.equal((await client('clientA', method, path, grant)).status, 404, `${method} ${path}`);
    assert.equal((await crm('clientA', method, path, grant)).status, 403, `crm ${method} ${path}`);
  }
  for (const path of ['/grants', '/grants/options', `/grants/${lastDay}`]) {
    assert.equal((await crm('clientA', 'GET', path)).status, 403, path);
  }
});

test('a client applies for a grant, and staff review the application', async () => {
  const make = async (extra) => {
    const { body } = await crm('admin', 'POST', '/grants', {
      title: `${tag} Apply`,
      institution: 'Ministry',
      deadline: today(),
      status: 'Open',
      ...extra,
    });
    trackGrant(body.id);
    return body.id;
  };
  const grantId = await make();
  const answers = {
    contactName: 'Contact Person',
    contactEmail: 'contact@firm.example',
    contactPhone: '+383 44 111 222',
    reason: 'We want to grow',
    projectDescription: 'A new machine',
    requestedAmount: 12500.5,
  };
  const apply = (who, extra) => client(who, 'POST', '/applications', { grantId, ...answers, ...extra });

  const empty = await client('clientA', 'POST', '/applications', { grantId });
  assert.deepEqual(Object.keys(empty.body.fields).sort(), Object.keys(answers).sort());
  const wrong = await apply('clientA', {
    contactEmail: 'x',
    contactPhone: 'abc',
    reason: '   ',
    requestedAmount: 0,
  });
  assert.deepEqual(Object.keys(wrong.body.fields).sort(), [
    'contactEmail',
    'contactPhone',
    'reason',
    'requestedAmount',
  ]);

  const created = await apply('clientA', {
    businessId: firm.B.id,
    status: 'Approved',
    submissionDate: '2020-01-01',
    submittedById: users.clientB.id,
    notes: 'Hacked',
    clientNote: 'Hacked',
  });
  assert.equal(created.status, 201, created.text);
  const { id } = created.body;
  const saved = await GrantApplication.findByPk(id);
  assert.deepEqual(
    [saved.businessId, saved.status, saved.submissionDate, saved.submittedById, saved.notes, saved.clientNote],
    [firm.A.id, 'Submitted', today(), users.clientA.id, null, null]
  );
  assert.equal(saved.requestedAmount, '12500.50');

  const again = await apply('clientA');
  assert.deepEqual([again.status, again.body.code], [409, 'APPLICATION_EXISTS']);
  assert.equal((await client('clientA', 'GET', `/grants/${grantId}`)).body.applicationId, id);
  assert.equal((await client('clientB', 'GET', `/grants/${grantId}`)).body.applicationId, null);
  const together = await Promise.all([apply('clientB'), apply('clientB'), apply('clientB')]);
  assert.deepEqual(together.map(({ status }) => status).sort(), [201, 409, 409]);

  const code = async (id) => (await apply('clientA', { grantId: id })).body.code;
  assert.equal(await code(await make({ status: 'Closed' })), 'GRANT_NOT_OPEN');
  const past = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  assert.equal(await code(await make({ deadline: past })), 'GRANT_EXPIRED');
  assert.equal(await code(2147483647), 'VALIDATION_ERROR');
  assert.equal((await crm('clientA', 'POST', '/applications', { businessId: firm.A.id, grantId })).status, 403);

  const amountOf = async (grantId, requestedAmount) => {
    const { status, body } = await apply('clientA', { grantId, requestedAmount });
    return status === 201 ? 'ok' : `${body.code} ${Object.keys(body.fields)}`;
  };
  const refused = 'AMOUNT_OUT_OF_RANGE requestedAmount';
  const limited = await make({ amount: 9000, minAmount: 100, maxAmount: 500 });
  assert.equal(await amountOf(limited, 99.99), refused);
  assert.equal(await amountOf(limited, 500.01), refused);
  assert.equal(await amountOf(limited, 500), 'ok');
  const whole = await make({ amount: 9000 });
  assert.equal(await amountOf(whole, 9000.01), refused);
  assert.equal(await amountOf(whole, 0.01), 'ok');
  const invalid = async (extra) => {
    const { status, body } = await crm('admin', 'POST', '/grants', {
      title: 'X',
      institution: 'X',
      deadline: today(),
      status: 'Open',
      ...extra,
    });
    if (status === 201) trackGrant(body.id);
    return Object.keys(body.fields ?? {});
  };
  assert.deepEqual(await invalid({ minAmount: 500, maxAmount: 100 }), ['maxAmount']);
  assert.deepEqual(await invalid({ amount: 100, maxAmount: 500 }), ['amount']);

  const file = await upload('clientA', { applicationId: id, fileName: 'plan.pdf' });
  assert.equal(file.status, 201);
  assert.ok((await upload('clientB', { applicationId: id })).body.fields.applicationId);
  const documents = `/documents?applicationId=${id}`;
  assert.equal((await client('clientA', 'GET', documents)).body.total, 1);
  assert.equal((await client('clientB', 'GET', documents)).body.total, 0);
  assert.equal((await crm('staffA', 'GET', documents)).body.items[0].fromClient, true);
  assert.equal((await crm('staffB', 'GET', documents)).body.total, 0);
  assert.equal((await crm('staffA', 'GET', `/documents/${file.body.id}/file`)).status, 200);
  assert.equal((await crm('staffB', 'GET', `/documents/${file.body.id}/file`)).status, 404);
  assert.equal((await client('clientB', 'GET', `/documents/${file.body.id}/file`)).status, 404);

  assert.equal((await crm('staffB', 'GET', `/applications/${id}`)).status, 404);
  const review = (await crm('staffA', 'GET', `/applications/${id}`)).body;
  assert.equal(review.reason, answers.reason);
  assert.equal(review.submittedBy.id, users.clientA.id);
  const edit = await crm('staffA', 'PUT', `/applications/${id}`, {
    businessId: firm.A.id,
    grantId,
    status: 'In Progress',
    submissionDate: today(),
    notes: 'INTERNAL',
    clientNote: 'Send the balance sheet',
    reason: 'Changed',
  });
  assert.equal(edit.status, 200);
  const shown = await client('clientA', 'GET', `/applications/${id}`);
  assert.deepEqual(
    [shown.body.status, shown.body.clientNote, shown.body.reason, shown.body.requestedAmount],
    ['In Progress', 'Send the balance sheet', answers.reason, '12500.50']
  );
  assert.doesNotMatch(shown.text, /INTERNAL|"notes"|submittedBy/);
  assert.equal((await client('clientB', 'GET', `/applications/${id}`)).status, 404);
  for (const [method, path] of [['PUT', ''], ['PATCH', '/status'], ['DELETE', '']]) {
    const change = await client('clientA', method, `/applications/${id}${path}`, { status: 'Approved' });
    assert.equal(change.status, 404, method);
  }
});

test('service requests are submitted by clients and handled by their employee', async () => {
  const body = { subject: `${tag} Help`, description: 'D', requestType: 'Marketing' };
  const created = await client('clientA', 'POST', '/service-requests', {
    ...body,
    businessId: firm.B.id,
    status: 'Resolved',
    createdById: users.clientB.id,
  });
  assert.equal(created.status, 201);
  const path = `/service-requests/${created.body.id}`;
  const saved = await ServiceRequest.findByPk(created.body.id);
  assert.deepEqual(
    [saved.businessId, saved.createdById, saved.status],
    [firm.A.id, users.clientA.id, 'New']
  );
  const empty = await client('clientA', 'POST', '/service-requests', { requestType: 'X' });
  assert.deepEqual(Object.keys(empty.body.fields).sort(), ['description', 'requestType', 'subject']);

  assert.equal((await client('clientA', 'GET', path)).body.subject, body.subject);
  assert.equal((await client('clientB', 'GET', path)).status, 404);
  assert.equal((await client('clientB', 'GET', '/service-requests')).body.total, 0);
  assert.equal((await crm('staffB', 'GET', path)).status, 404);
  assert.equal((await crm('staffB', 'GET', `/service-requests?search=${tag}`)).body.total, 0);
  assert.equal((await crm('admin', 'GET', `/service-requests?search=${tag}`)).body.total, 1);

  assert.equal((await client('clientA', 'PATCH', `${path}/status`, { status: 'Resolved' })).status, 404);
  assert.equal((await crm('staffB', 'PATCH', `${path}/status`, { status: 'Resolved' })).status, 404);
  assert.equal((await crm('staffA', 'PATCH', `${path}/status`, { status: 'Done' })).status, 400);
  assert.equal((await client('clientA', 'GET', '/dashboard')).body.totals.pendingRequests, 1);
  assert.equal((await crm('staffA', 'PATCH', `${path}/status`, { status: 'Resolved' })).status, 200);
  assert.equal((await client('clientA', 'GET', path)).body.status, 'Resolved');
  assert.equal((await client('clientA', 'GET', '/dashboard')).body.totals.pendingRequests, 0);
  assert.match((await newest('clientA')).message, /E përfunduar/);
});

test('clients upload and download their own documents', async () => {
  const created = await upload('clientA', {
    fileName: 'C:\\temp\\../Bilanci çë.pdf',
    projectId: project.A,
    businessId: firm.B.id,
    visibility: 'Internal',
  });
  assert.equal(created.status, 201, created.text);
  const saved = await Document.findByPk(created.body.id);
  assert.deepEqual(
    [saved.businessId, saved.visibility, saved.fileName, saved.mimeType],
    [firm.A.id, 'Client', 'Bilanci çë.pdf', 'application/pdf']
  );
  const [item] = (await client('clientA', 'GET', '/documents')).body.items;
  assert.deepEqual([item.project.id, item.fromClient], [project.A, true]);

  const file = `/documents/${created.body.id}/file`;
  const download = await client('clientA', 'GET', file);
  assert.equal(download.status, 200);
  assert.equal(download.text, PDF.toString());
  assert.match(download.headers.get('content-disposition'), /^attachment;.*Bilanci%20%C3%A7%C3%AB\.pdf/);
  assert.equal(download.headers.get('x-content-type-options'), 'nosniff');

  assert.equal((await client('clientB', 'GET', file)).status, 404);
  assert.equal((await client('clientB', 'GET', '/documents')).body.total, 0);
  assert.equal((await crm('staffB', 'GET', file)).status, 404);
  assert.equal((await crm('staffA', 'GET', file)).status, 200);
  assert.equal((await request('GET', `/client${file}`)).status, 401);
  assert.ok((await upload('clientA', { projectId: project.B })).body.fields.projectId);
  assert.ok((await upload('clientA', { applicationId: application.B })).body.fields.applicationId);

  const hide = await crm('staffA', 'PATCH', `/documents/${created.body.id}`, { visibility: 'Internal' });
  assert.equal(hide.body.code, 'DOCUMENT_FROM_CLIENT');
});

test('internal documents stay hidden until they are shared', async () => {
  const created = await upload('staffA', { businessId: firm.A.id, applicationId: application.A, fileName: 'secret.pdf' });
  assert.equal(created.status, 201, created.text);
  const { id } = created.body;
  const seen = async () => (await client('clientA', 'GET', '/documents?search=secret')).body.total;
  assert.equal(await seen(), 0);
  assert.equal((await client('clientA', 'GET', `/documents/${id}/file`)).status, 404);
  assert.doesNotMatch((await client('clientA', 'GET', '/dashboard')).text, /secret/);

  assert.equal((await crm('staffB', 'PATCH', `/documents/${id}`, { visibility: 'Client' })).status, 404);
  assert.equal((await crm('staffA', 'PATCH', `/documents/${id}`, { visibility: 'Client' })).status, 200);
  assert.equal(await seen(), 1);
  assert.equal((await client('clientA', 'GET', `/documents/${id}/file`)).status, 200);
  assert.match((await newest('clientA')).message, /secret\.pdf/);

  assert.equal((await upload('staffB', { businessId: firm.A.id })).status, 400);
  assert.equal((await upload('staffA', {})).status, 400);

  const { storagePath } = await Document.findByPk(id);
  const stored = () => readdir(new URL('../storage/documents/', import.meta.url));
  assert.ok((await stored()).includes(storagePath));
  assert.equal((await crm('staffB', 'DELETE', `/documents/${id}`)).status, 404);
  assert.equal((await crm('staffA', 'DELETE', `/documents/${id}`)).status, 204);
  assert.ok(!(await stored()).includes(storagePath), 'the file is deleted too');
});

test('only permitted file types and sizes are accepted', async () => {
  const before = await Document.count({ where: { businessId: firm.A.id } });
  const code = async (fileName, content) => (await upload('clientA', { fileName }, content)).body.code;
  assert.equal(await code('page.html', Buffer.from('<script>')), 'FILE_TYPE_NOT_ALLOWED');
  assert.equal(await code('fake.pdf', Buffer.from('<script>')), 'FILE_TYPE_NOT_ALLOWED');
  assert.equal(await code('plan.pdf.exe', PDF), 'FILE_TYPE_NOT_ALLOWED');
  assert.equal(await code('archive.docx', Buffer.from('PK\x03\x04 other')), 'FILE_TYPE_NOT_ALLOWED');
  assert.equal(await code('empty.pdf', Buffer.alloc(0)), 'FILE_REQUIRED');
  assert.equal(await code('', PDF), 'VALIDATION_ERROR');
  const big = Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)]);
  const tooLarge = await upload('clientA', {}, big);
  assert.deepEqual([tooLarge.status, tooLarge.body.code], [413, 'FILE_TOO_LARGE']);
  assert.equal(await Document.count({ where: { businessId: firm.A.id } }), before);
});

test('notifications are private and can be marked as read', async () => {
  const unread = async (who) => (await client(who, 'GET', '/notifications/unread')).body.unread;
  const total = await unread('clientA');
  assert.ok(total > 1);
  const { id } = await newest('clientA');
  const others = await unread('clientB');
  assert.equal((await client('clientB', 'PATCH', `/notifications/${id}/read`)).status, 404);
  assert.equal(await unread('clientA'), total);

  assert.equal((await client('clientA', 'PATCH', `/notifications/${id}/read`)).status, 200);
  assert.equal(await unread('clientA'), total - 1);
  assert.equal((await client('clientA', 'GET', '/notifications?isRead=true')).body.total, 1);
  assert.equal((await client('clientA', 'POST', '/notifications/read')).status, 204);
  assert.equal(await unread('clientA'), 0);
  assert.equal(await unread('clientB'), others, 'the other client is not affected');
});

test('clients change their name but not their role, email or business', async () => {
  const response = await client('clientA', 'PUT', '/profile', {
    fullName: 'New Name',
    email: 'other@test.example',
    role: 'admin',
    isActive: false,
    businessId: firm.B.id,
  });
  assert.equal(response.status, 200);
  const saved = await User.findByPk(users.clientA.id);
  assert.deepEqual(
    [saved.fullName, saved.email, saved.role, saved.isActive],
    ['New Name', users.clientA.email, 'client', true]
  );
  assert.equal((await client('clientA', 'GET', '/business')).body.business.id, firm.A.id);
});

test('changing the password ends other sessions', async () => {
  const newPassword = `${PASSWORD}-2`;
  const change = (body) => client('clientB', 'PUT', '/password', body);
  const wrong = await change({ currentPassword: 'wrong', newPassword });
  assert.deepEqual([wrong.status, wrong.body.code], [400, 'WRONG_PASSWORD']);
  assert.ok((await change({ currentPassword: PASSWORD, newPassword: 'short' })).body.fields.newPassword);

  // Session times are whole seconds, so the old session must be a second older.
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const done = await change({ currentPassword: PASSWORD, newPassword });
  assert.equal(done.status, 204);
  assert.equal((await client('clientB', 'GET', '/business')).status, 401, 'old session');
  cookies.clientB = done.setCookie.split(';')[0];
  assert.equal((await client('clientB', 'GET', '/business')).status, 200, 'current session');
  assert.equal((await login(users.clientB)).status, 401);
  assert.equal((await login(users.clientB, newPassword)).status, 200);
});
