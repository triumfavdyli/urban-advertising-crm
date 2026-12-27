// Tests use the real database. They create their own uniquely named records and
// afterwards delete exactly those records, by id. Other data is never touched.
import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import app from '../app.js';
import { sequelize } from '../config/database.js';
import {
  Activity,
  AuditLog,
  Business,
  ClientProfile,
  Commission,
  Contact,
  Document,
  Grant,
  GrantApplication,
  Lead,
  Notification,
  Partner,
  Project,
  Referral,
  ServiceRequest,
  Task,
  User,
} from '../models/index.js';
import { hashPassword } from '../utils/password.js';
import { removeFile } from '../utils/storage.js';

export const PASSWORD = `Test-${randomUUID()}`;
export const uniqueEmail = () => `test-${randomUUID()}@test.example`;

const passwordHash = await hashPassword(PASSWORD);
const userIds = [];
const businessIds = [];
const grantIds = [];
let server;

export async function startServer() {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
}

export const trackUser = (id) => userIds.push(id);
export const trackBusiness = (id) => businessIds.push(id);
export const trackGrant = (id) => grantIds.push(id);

export async function createUser(role, values = {}) {
  const user = await User.create({
    fullName: `Test ${role}`,
    email: uniqueEmail(),
    password: passwordHash,
    role,
    ...values,
  });
  trackUser(user.id);
  return user;
}

export async function createBusiness(values = {}) {
  const business = await Business.create({
    name: 'Test Business',
    sector: 'Test',
    municipality: 'Test',
    source: 'Other',
    ...values,
  });
  businessIds.push(business.id);
  return business;
}

const url = (path) => `http://localhost:${server.address().port}/api${path}`;

export async function request(method, path, { body, cookie, origin } = {}) {
  const response = await fetch(url(path), {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(cookie && { Cookie: cookie }),
      ...(origin && { Origin: origin }),
    },
    body: body && JSON.stringify(body),
  });
  return read(response);
}

export async function uploadFile(path, params, content, cookie) {
  const response = await fetch(url(`${path}?${new URLSearchParams(params)}`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', Cookie: cookie },
    body: content,
  });
  return read(response);
}

async function read(response) {
  const text = await response.text();
  return {
    status: response.status,
    text,
    body: response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null,
    headers: response.headers,
    setCookie: response.headers.get('set-cookie'),
  };
}

export async function login(user, password = PASSWORD) {
  const response = await request('POST', '/auth/login', { body: { email: user.email, password } });
  return { ...response, cookie: response.setCookie?.split(';')[0] };
}

export async function cleanUp() {
  await AuditLog.destroy({
    where: {
      [Op.or]: [{ userId: userIds }, { entityType: 'user', entityId: userIds }],
    },
  });
  await Activity.destroy({
    where: { [Op.or]: [{ userId: userIds }, { businessId: businessIds }] },
  });
  const documents = await Document.findAll({ where: { businessId: businessIds } });
  await Promise.all(documents.map((document) => removeFile(document.storagePath)));
  await Document.destroy({ where: { businessId: businessIds } });
  await ServiceRequest.destroy({ where: { businessId: businessIds } });
  await Notification.destroy({ where: { userId: userIds } });
  await Task.destroy({ where: { assignedUserId: userIds } });
  await Project.destroy({ where: { businessId: businessIds } });
  await GrantApplication.destroy({ where: { businessId: businessIds } });
  await Grant.destroy({ where: { id: grantIds } });
  const referrals = await Referral.findAll({ where: { businessId: businessIds } });
  const referralIds = referrals.map(({ id }) => id);
  await Commission.destroy({ where: { referralId: referralIds } });
  await Referral.destroy({ where: { id: referralIds } });
  await Lead.destroy({ where: { businessId: businessIds } });
  await ClientProfile.destroy({ where: { userId: userIds } });
  await Partner.destroy({ where: { userId: userIds } });
  await Contact.destroy({ where: { businessId: businessIds } });
  await Business.destroy({ where: { id: businessIds } });
  await User.destroy({ where: { id: userIds } });
  if (server) await new Promise((resolve) => server.close(resolve));
  await sequelize.close();
}
