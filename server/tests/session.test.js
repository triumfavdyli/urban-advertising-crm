import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { env } from '../config/env.js';
import { cleanUp, createUser, login, request, startServer } from './helpers.js';

before(startServer);
after(cleanUp);

// The environment is read once at startup, so each mode needs its own process.
function cookieOptionsIn(mode) {
  const script = `
    import { endSession, startSession } from './utils/session.js';
    const options = [];
    startSession({ cookie: (name, value, given) => options.push(given) }, { id: 1 });
    endSession({ clearCookie: (name, given) => options.push(given) });
    console.log(JSON.stringify(options));`;
  const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, NODE_ENV: mode },
    encoding: 'utf8',
  });
  return JSON.parse(output).map(({ httpOnly, sameSite, secure }) => ({ httpOnly, sameSite, secure }));
}

test('the login cookie works across sites in production and stays strict locally', () => {
  const production = { httpOnly: true, sameSite: 'none', secure: true };
  const development = { httpOnly: true, sameSite: 'strict', secure: false };
  assert.deepEqual(cookieOptionsIn('production'), [production, production]);
  assert.deepEqual(cookieOptionsIn('development'), [development, development]);
});

test('other sites cannot change data with the login cookie', async () => {
  const { cookie } = await login(await createUser('admin'));
  const markRead = (origin) => request('POST', '/crm/notifications/read', { cookie, origin });

  for (const origin of ['https://evil.example', 'null']) {
    const response = await markRead(origin);
    assert.equal(response.status, 403, origin);
    assert.equal(response.body.code, 'FORBIDDEN');
  }
  assert.ok((await markRead(env.clientUrl)).status < 300);
  assert.ok((await markRead()).status < 300);
});
