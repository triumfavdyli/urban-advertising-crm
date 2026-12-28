import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { trustedProxies } from '../config/trustedProxies.js';

// Mirrors production: the test connects from loopback, like Render's own proxy.
async function clientAddress(forwardedFor) {
  const app = express().set('trust proxy', trustedProxies);
  app.get('/', (req, res) => res.send(req.ip));
  const server = await new Promise((resolve) => {
    const started = app.listen(0, () => resolve(started));
  });
  try {
    const response = await fetch(`http://localhost:${server.address().port}`, {
      headers: { 'X-Forwarded-For': forwardedFor },
    });
    return await response.text();
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('the client address is found behind Cloudflare and Render', async () => {
  assert.equal(await clientAddress('203.0.113.7, 172.68.1.1, 10.20.30.40'), '203.0.113.7');
  assert.equal(await clientAddress('203.0.113.7, 172.68.1.1'), '203.0.113.7');
  assert.equal(await clientAddress('203.0.113.7'), '203.0.113.7');
});

test('a client cannot choose its own address', async () => {
  assert.equal(await clientAddress('1.2.3.4, 203.0.113.7, 172.68.1.1, 10.20.30.40'), '203.0.113.7');
});
