import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { env } from '../config/env.js';
import { Business, Grant, GrantApplication } from '../models/index.js';
import { timing } from '../services/aiAnswers.js';
import {
  cleanUp,
  createBusiness,
  createUser,
  login,
  request,
  startServer,
  trackGrant,
} from './helpers.js';

// Gemini is replaced (mocked), so the tests cost nothing and need no key or internet.
const KEY = 'test-key-that-must-stay-secret';
const realFetch = globalThis.fetch;
let calls = [];
let reply;
globalThis.fetch = (url, options) => {
  if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return realFetch(url, options);
  calls.push({ url, headers: options.headers, body: JSON.parse(options.body), text: options.body });
  return Promise.resolve().then(reply);
};

const json = (status, body) => new Response(JSON.stringify(body), { status });
const finished = (parts, finishReason = 'STOP') =>
  json(200, { candidates: [{ content: { role: 'model', parts }, finishReason }] });
const answer = (value) =>
  finished([{ text: 'Thinking', thought: true }, { text: JSON.stringify(value) }]);

const users = {};
const cookies = {};
const firm = {};
const grants = {};
const ask = (who, path, body) => request('POST', `/crm/grants/${path}`, { body, cookie: cookies[who] });
const summarize = (who, id = grants.full.id) => ask(who, `${id}/ai-summary`);
const match = (who, businessId, id = grants.full.id) => ask(who, `${id}/ai-match`, { businessId });

const SUMMARY = {
  summary: 'Përmbledhje',
  criteria: [
    { text: 'I regjistruar', quote: 'Biznesi duhet  të jetë i REGJISTRUAR' },
    { text: 'E shpikur', quote: 'së paku pesë vjet përvojë' },
    { text: 'Pa citat', quote: '' },
  ],
  documents: [],
  deadlines: [],
  amounts: [],
  missing: ['Dokumentet e kërkuara'],
  checks: ['Verifiko afatin'],
};
const criterion = (result, quote = 'i regjistruar') => ({ text: 'K', quote, result, reason: 'R' });
const MATCH = {
  criteria: [criterion('met')],
  missing: [],
  checks: ['C'],
  assessment: 'likely',
  explanation: 'E',
};

before(async () => {
  await startServer();
  const roles = {
    admin: 'admin',
    errors: 'admin',
    busy: 'admin',
    retry: 'admin',
    slow: 'admin',
    staffA: 'employee',
    staffB: 'employee',
    client: 'client',
    partner: 'partner',
  };
  for (const [key, role] of Object.entries(roles)) {
    users[key] = await createUser(role);
    cookies[key] = (await login(users[key])).cookie;
  }
  for (const side of ['A', 'B']) {
    firm[side] = await createBusiness({
      name: `Secret Name ${side}`,
      sector: 'Turizëm',
      municipality: 'Pejë',
      phone: '+383 44 999 999',
      email: 'secret@test.example',
      address: 'Secret Street',
      notes: 'SECRET NOTE',
      assignedEmployeeId: users[`staff${side}`].id,
    });
  }
  const create = async (name, values) => {
    grants[name] = await Grant.create({
      title: `Test ${name}`,
      institution: 'I',
      deadline: '2099-01-01',
      status: 'Open',
      ...values,
    });
    trackGrant(grants[name].id);
  };
  await create('full', {
    description: 'Mbështetje për makineri.',
    eligibilityCriteria: 'Biznesi duhet të jetë\ni regjistruar në Kosovë.',
    eligibleSectors: 'Bujqësi,Turizëm',
    amount: 5000,
  });
  await create('empty', { description: '  ', eligibilityCriteria: null });
  await create('old', { description: 'Tekst', deadline: '2020-01-01', status: 'Closed', eligibleSectors: 'Bujqësi' });
});
beforeEach(() => {
  env.gemini.apiKey = KEY;
  calls = [];
  reply = () => answer(SUMMARY);
});
after(async () => {
  globalThis.fetch = realFetch;
  await cleanUp();
});

test('only admins and employees reach the assistant', async () => {
  for (const [who, status] of [['client', 403], ['partner', 403], ['nobody', 401]]) {
    assert.equal((await summarize(who)).status, status);
    assert.equal((await match(who, firm.A.id)).status, status);
    const { status: got } = await request('GET', '/crm/ai/status', { cookie: cookies[who] });
    assert.equal(got, status);
  }
  assert.equal(calls.length, 0);
});

test('without a key only the assistant is unavailable', async () => {
  env.gemini.apiKey = '';
  const status = await request('GET', '/crm/ai/status', { cookie: cookies.staffA });
  assert.deepEqual(status.body, { configured: false });
  for (const response of [await summarize('staffA'), await match('staffA', firm.A.id)]) {
    assert.equal(response.status, 503);
    assert.equal(response.body.code, 'AI_NOT_CONFIGURED');
  }
  assert.equal(calls.length, 0);
  const grant = await request('GET', `/crm/grants/${grants.full.id}`, { cookie: cookies.staffA });
  assert.equal(grant.status, 200);
});

test('a summary marks items that are not in the grant text', async () => {
  const { status, body, text } = await summarize('staffA');
  assert.equal(status, 200, text);
  assert.deepEqual(body.criteria.map(({ verified }) => verified), [true, false, false]);
  assert.deepEqual(body.missing, SUMMARY.missing);
  assert.ok(!text.includes(KEY));

  const [{ url, headers, body: sent, text: sentText }] = calls;
  assert.ok(url.endsWith(`/models/${env.gemini.model}:generateContent`), url);
  assert.equal(headers['x-goog-api-key'], KEY);
  assert.ok(!url.includes(KEY) && !sentText.includes(KEY));
  assert.equal(sent.generationConfig.responseMimeType, 'application/json');
  const check = (schema) => {
    if (schema.type === 'object') {
      assert.equal(schema.additionalProperties, false);
      assert.deepEqual(schema.required, Object.keys(schema.properties));
      Object.values(schema.properties).forEach(check);
    }
    if (schema.type === 'array') check(schema.items);
  };
  check(sent.generationConfig.responseJsonSchema);
});

test('a match sends only the needed business data and changes nothing', async () => {
  reply = () => answer(MATCH);
  const applications = () => GrantApplication.count({ where: { grantId: grants.full.id } });
  const { status, body, text } = await match('staffA', firm.A.id);
  assert.equal(status, 200, text);
  assert.equal(body.assessment, 'likely');
  assert.deepEqual(body.warnings, []);
  assert.deepEqual(JSON.parse(calls[0].body.contents[0].parts[0].text).business, {
    sector: 'Turizëm',
    municipality: 'Pejë',
    numberOfEmployees: null,
    hasRegistrationNumber: false,
  });
  assert.ok(!/secret|999 999/i.test(calls[0].text));
  assert.equal(await applications(), 0);
  assert.equal((await Business.findByPk(firm.A.id)).status, firm.A.status);
  assert.equal((await Grant.findByPk(grants.full.id)).status, 'Open');
});

test('employees compare only businesses assigned to them', async () => {
  reply = () => answer(MATCH);
  assert.equal((await match('staffA', firm.B.id)).status, 400);
  assert.equal((await match('staffA', 999999999)).status, 400);
  assert.equal((await match('staffA', 'x')).status, 400);
  assert.equal(calls.length, 0);
  assert.equal((await match('admin', firm.B.id)).status, 200);
});

test('the assessment is not better than the criteria', async () => {
  const assessed = async (criteria, assessment = 'likely') => {
    reply = () => answer({ ...MATCH, criteria, assessment });
    return (await match('admin', firm.A.id)).body.assessment;
  };
  assert.equal(await assessed([criterion('met'), criterion('unknown')]), 'possible');
  assert.equal(await assessed([criterion('met'), criterion('met', 'made up')]), 'possible');
  assert.equal(await assessed([criterion('met', 'made up')]), 'insufficient');
  assert.equal(await assessed([]), 'insufficient');
  assert.equal(await assessed([criterion('not_met')], 'unlikely'), 'unlikely');
  assert.equal(await assessed([criterion('met', 'Bujqësi, Turizëm')]), 'likely');
});

test('warnings come from the CRM data', async () => {
  reply = () => answer(MATCH);
  await GrantApplication.create({ businessId: firm.B.id, grantId: grants.old.id, status: 'Draft' });
  const { body } = await match('staffB', firm.B.id, grants.old.id);
  assert.deepEqual(body.warnings, [
    'grantClosed',
    'grantExpired',
    'alreadyApplied',
    'sectorNotListed',
  ]);
});

test('a grant without text is refused before the AI is asked', async () => {
  assert.equal((await summarize('admin', grants.empty.id)).body.code, 'GRANT_TEXT_MISSING');
  assert.equal((await match('admin', firm.A.id, grants.empty.id)).body.code, 'GRANT_TEXT_MISSING');
  assert.equal((await summarize('admin', 999999999)).status, 404);
  assert.equal(calls.length, 0);
});

test('failures of the AI service become clear errors without details', async () => {
  const error = (code, status, reason) => () =>
    json(code, { error: { code, status, message: KEY, details: reason && [{ reason }] } });
  const failing = (values) => () => {
    throw Object.assign(new Error(KEY), values);
  };
  const cases = [
    [error(400, 'INVALID_ARGUMENT', 'API_KEY_INVALID'), 502, 'AI_KEY_INVALID'],
    [error(403, 'PERMISSION_DENIED'), 502, 'AI_KEY_INVALID'],
    [error(429, 'RESOURCE_EXHAUSTED'), 503, 'AI_QUOTA'],
    [error(400, 'INVALID_ARGUMENT'), 502, 'AI_MISCONFIGURED'],
    [error(500), 503, 'AI_UNAVAILABLE'],
    [() => new Response('<html>', { status: 502 }), 503, 'AI_UNAVAILABLE'],
    [error(404, 'NOT_FOUND'), 502, 'AI_MISCONFIGURED'],
    [failing({ name: 'TimeoutError' }), 504, 'AI_TIMEOUT'],
    [failing({ name: 'TypeError' }), 503, 'AI_UNAVAILABLE'],
    [() => new Response('not json'), 502, 'AI_INVALID_RESPONSE'],
    [() => json(200, null), 502, 'AI_INVALID_RESPONSE'],
    [() => json(200, { candidates: [] }), 502, 'AI_INVALID_RESPONSE'],
    [() => json(200, { promptFeedback: { blockReason: 'SAFETY' } }), 502, 'AI_INVALID_RESPONSE'],
    [() => finished([{ text: '{}' }], 'MAX_TOKENS'), 502, 'AI_INVALID_RESPONSE'],
    [() => finished(undefined), 502, 'AI_INVALID_RESPONSE'],
    [() => finished([{ text: '{"summary":' }]), 502, 'AI_INVALID_RESPONSE'],
    [() => answer({ summary: 'Only this' }), 502, 'AI_INVALID_RESPONSE'],
  ];
  for (const [respond, status, code] of cases) {
    reply = respond;
    const response = await summarize('errors');
    assert.deepEqual([response.status, response.body.code], [status, code]);
    assert.ok(!response.text.includes(KEY));
  }
});

test('a busy AI service is asked once more', async () => {
  const busy = () => json(503, { error: { code: 503, status: 'UNAVAILABLE' } });
  reply = () => (calls.length === 1 ? busy() : answer(SUMMARY));
  assert.equal((await summarize('retry')).status, 200);
  assert.equal(calls.length, 2);

  calls = [];
  reply = busy;
  assert.equal((await summarize('retry')).body.code, 'AI_UNAVAILABLE');
  assert.equal(calls.length, 2);
});

test('a slow answer is collected with further requests, only by the user who asked', async (t) => {
  const { wait } = timing;
  t.after(() => {
    timing.wait = wait;
  });
  // Netlify ends requests after 26 seconds.
  assert.ok(wait <= 22000);

  const collect = (who, id) => request('GET', `/crm/ai/answers/${id}`, { cookie: cookies[who] });
  const askSlowly = async () => {
    timing.wait = 50;
    let finish;
    const later = new Promise((resolve) => (finish = resolve));
    reply = () => later;
    const { status, body } = await summarize('slow');
    assert.equal(status, 202);
    assert.equal((await collect('slow', body.id)).status, 202);
    timing.wait = wait;
    return { id: body.id, finish };
  };

  const good = await askSlowly();
  good.finish(answer(SUMMARY));
  const { status, body } = await collect('slow', good.id);
  assert.equal(status, 200);
  assert.equal(body.summary, SUMMARY.summary);
  assert.equal((await collect('admin', good.id)).status, 404);
  assert.equal((await collect('client', good.id)).status, 403);
  assert.equal((await collect('nobody', good.id)).status, 401);
  assert.equal((await collect('slow', 'unknown')).status, 404);
  assert.equal(calls.length, 1);

  const bad = await askSlowly();
  bad.finish(json(429, {}));
  const failed = await collect('slow', bad.id);
  assert.deepEqual([failed.status, failed.body.code], [503, 'AI_QUOTA']);
});

test('the number of AI requests per user is limited', async () => {
  const codes = [];
  for (let i = 0; i < 21; i++) codes.push((await summarize('busy')).status);
  assert.deepEqual([codes[19], codes[20]], [200, 429]);
  assert.equal((await summarize('busy')).body.code, 'AI_LIMIT');
  assert.equal(calls.length, 20);
});
