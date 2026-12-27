import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { cleanUp, createUser, login, request, startServer, uniqueEmail } from './helpers.js';

const users = {};

before(async () => {
  await startServer();
  for (const role of ['admin', 'employee', 'client', 'partner']) {
    users[role] = await createUser(role);
  }
});
after(cleanUp);

test('all four roles can log in, without the password being returned', async () => {
  for (const [role, user] of Object.entries(users)) {
    const response = await login(user);
    assert.equal(response.status, 200, role);
    assert.deepEqual(response.body.user, {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role,
    });
    assert.match(response.setCookie, /HttpOnly/);
    assert.match(response.setCookie, /SameSite=Strict/);
    assert.doesNotMatch(response.text, /password|\$2b\$/);

    const me = await request('GET', '/auth/me', { cookie: response.cookie });
    assert.equal(me.body.user.role, role);
    assert.doesNotMatch(me.text, /password|\$2b\$/);
  }
});

test('email is not case sensitive', async () => {
  const response = await login({ email: ` ${users.admin.email.toUpperCase()} ` });
  assert.equal(response.status, 200);
});

test('wrong password and unknown email get the same answer', async () => {
  const wrong = await login(users.admin, 'wrong-password');
  const unknown = await login({ email: uniqueEmail() });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.code, 'INVALID_CREDENTIALS');
  assert.equal(wrong.setCookie, null);
  assert.deepEqual([unknown.status, unknown.body], [wrong.status, wrong.body]);
});

test('invalid login input is rejected', async () => {
  for (const body of [undefined, {}, { email: 'x', password: 'y' }, { email: { a: 1 }, password: [] }]) {
    const response = await request('POST', '/auth/login', { body });
    assert.equal(response.status, 400);
    assert.equal(response.body.code, 'VALIDATION_ERROR');
  }
});

test('missing, altered, expired and unsigned tokens are rejected', async () => {
  const claims = { subject: String(users.admin.id) };
  const tokens = [
    undefined,
    'nonsense',
    jwt.sign({}, 'x'.repeat(40), claims),
    jwt.sign({}, env.jwt.secret, { ...claims, expiresIn: -10 }),
    jwt.sign({}, null, { ...claims, algorithm: 'none' }),
  ];
  for (const token of tokens) {
    const response = await request('GET', '/auth/me', {
      cookie: token && `urban_crm_session=${token}`,
    });
    assert.equal(response.status, 401);
  }
});

test('deactivated accounts cannot log in, and open sessions stop working', async () => {
  const user = await createUser('employee');
  const { cookie } = await login(user);
  await user.update({ isActive: false });
  assert.equal((await request('GET', '/auth/me', { cookie })).status, 401);
  const again = await login(user);
  assert.equal(again.status, 403);
  assert.equal(again.body.code, 'ACCOUNT_INACTIVE');
});

test('logout clears the session cookie', async () => {
  const response = await request('POST', '/auth/logout');
  assert.equal(response.status, 204);
  assert.match(response.setCookie, /urban_crm_session=;.*Expires=Thu, 01 Jan 1970/);
});

test('repeated failed logins are blocked', async () => {
  let response;
  for (let attempt = 0; attempt < 21; attempt += 1) {
    response = await request('POST', '/auth/login', { body: {} });
  }
  assert.equal(response.status, 429);
  assert.equal(response.body.code, 'TOO_MANY_ATTEMPTS');
});
