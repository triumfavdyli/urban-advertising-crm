const PAGES = {
  application: 'applications',
  project: 'projects',
  service_request: 'service-requests',
}

export function notificationPath({ entityType, entityId }, role) {
  if (!entityId) return null
  const area = role === 'client' ? '/client' : '/crm'
  if (PAGES[entityType]) return `${area}/${PAGES[entityType]}/${entityId}`
  if (entityType === 'task') return `/crm/tasks?id=${entityId}`
  if (entityType === 'document') return `${area}/documents`
  return null
}
