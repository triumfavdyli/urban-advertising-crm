import assert from 'node:assert/strict'
import { test } from 'node:test'
import { notificationPath } from '../src/services/notificationLinks.js'

test('notifications lead to their record in the area of the user', () => {
  const path = (entityType, role) => notificationPath({ entityType, entityId: 7 }, role)
  for (const role of ['admin', 'employee']) {
    assert.equal(path('task', role), '/crm/tasks?id=7')
    assert.equal(path('application', role), '/crm/applications/7')
    assert.equal(path('service_request', role), '/crm/service-requests/7')
  }
  assert.equal(path('application', 'client'), '/client/applications/7')
  assert.equal(path('project', 'client'), '/client/projects/7')
  assert.equal(path('document', 'client'), '/client/documents')
  assert.equal(notificationPath({ entityType: null, entityId: null }, 'admin'), null)
  assert.equal(path('something', 'admin'), null)
})
